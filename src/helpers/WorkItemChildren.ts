import { getApi } from "../api/client";
import { IWorkItemChild } from "../modules/api-client/types";

/** The Azure DevOps state category a child state belongs to, or "unknown" when it is not resolved yet. */
export type TChildCategory = "Proposed" | "InProgress" | "Resolved" | "Completed" | "Removed" | "unknown";

/** What the counter shows: closed children out of all children, "Removed" not counted at all. */
export interface IChildrenSummary {
    resolved: number;
    total: number;
}

export interface IChildEntry {
    id: number;
    state: string;
    type: string;
    title: string;
    category: TChildCategory;
    at: number;
}

export interface IChildView {
    id: number;
    state: string;
    type: string;
    title: string;
    category: TChildCategory;
}

/** How long a child state may be shown before it is fetched again. */
const CHILD_TTL_MS = 5 * 60 * 1000;

/** A failed request is retried no more often than this. */
const FAILED_RETRY_MS = 60 * 1000;

/**
 * Fallback for when the states of a work item type cannot be read: the category names are
 * customizable, so this is only the standard set that Azure DevOps ships with.
 */
const STANDARD_COMPLETED_STATES = ["resolved", "closed", "done", "completed"];
const STANDARD_REMOVED_STATES = ["removed"];

export function isChildDone(entry: Pick<IChildEntry, "state" | "category">): boolean {
    if (entry.category === "Resolved" || entry.category === "Completed") return true;
    if (entry.category !== "unknown") return false;

    return STANDARD_COMPLETED_STATES.includes((entry.state || "").toLowerCase());
}

export function isChildRemoved(entry: Pick<IChildEntry, "state" | "category">): boolean {
    if (entry.category === "Removed") return true;
    if (entry.category !== "unknown") return false;

    return STANDARD_REMOVED_STATES.includes((entry.state || "").toLowerCase());
}

/** Counts the children of one item. Removed children are not children anyone tracks any more. */
export function summarizeChildren(entries: Pick<IChildEntry, "state" | "category">[]): IChildrenSummary {
    let resolved = 0;
    let total = 0;

    for (const entry of entries) {
        if (isChildRemoved(entry)) continue;

        total++;
        if (isChildDone(entry)) resolved++;
    }

    return { resolved, total };
}

/**
 * Session cache of the state of every child work item seen in a query block.
 *
 * The parent work items already carry the ids of their children in the relations of the response
 * (`$expand=all`, needed for the pull request marker anyway), so only the state of each child has to
 * be asked for. `ensure` batches everything the mounted rows ask for during one commit into a single
 * `workitemsbatch` per collection, and collapsed blocks, whose rows are unmounted, cost nothing.
 *
 * Whether a child counts as closed comes from the *category* of its state, not from its name: the
 * projects of this server rename states freely ("Ready for Review", "Paused", "False Positive"
 * which is a "Removed" one), so a name list would be wrong.
 */
export default class WorkItemChildren {
    private static cache = new Map<string, IChildEntry>();
    private static loading = new Set<string>();
    private static failedAt = new Map<string, number>();
    private static listeners = new Set<() => void>();

    /** ids waiting for the next flush, per account and collection. */
    private static queue = new Map<string, { accountId: string; collectionName: string; ids: Set<number> }>();
    private static flushScheduled = false;

    /** states of a work item type by its href, so a type is read once per session. */
    private static categories = new Map<string, Promise<Record<string, string>>>();

    public static subscribe = (listener: () => void): (() => void) => {
        WorkItemChildren.listeners.add(listener);
        return () => {
            WorkItemChildren.listeners.delete(listener);
        };
    };

    /** Test hook: forgets everything, including the pending requests. */
    public static reset() {
        WorkItemChildren.cache.clear();
        WorkItemChildren.loading.clear();
        WorkItemChildren.failedAt.clear();
        WorkItemChildren.listeners.clear();
        WorkItemChildren.queue.clear();
        WorkItemChildren.categories.clear();
        WorkItemChildren.flushScheduled = false;
    }

    public static key(accountId: string, collectionName: string, id: number): string {
        return [accountId, collectionName, id].join("|");
    }

    /** The states of the given children in order, as a value React can compare between renders. */
    public static snapshot(accountId: string, collectionName: string, ids: number[]): string {
        return ids
            .map((id) => {
                const entry = WorkItemChildren.cache.get(WorkItemChildren.key(accountId, collectionName, id));
                if (!entry) return "-";
                if (isChildRemoved(entry)) return "x";
                return (isChildDone(entry) ? "d" : "p") + entry.state;
            })
            .join(",");
    }

    /**
     * The counter of one item, or `undefined` while the state of at least one child is unknown.
     * An item whose children are all removed has nothing to show, hence the `total === 0` check
     * at the call site.
     */
    public static summary(accountId: string, collectionName: string, ids: number[]): IChildrenSummary | undefined {
        const entries: IChildEntry[] = [];

        for (const id of ids) {
            const entry = WorkItemChildren.cache.get(WorkItemChildren.key(accountId, collectionName, id));
            if (!entry) return undefined;
            entries.push(entry);
        }

        return summarizeChildren(entries);
    }

    /** The known children of one item, the ones still open first, so the hint is useful at a glance. */
    public static describe(accountId: string, collectionName: string, ids: number[]): IChildView[] {
        const views: IChildView[] = [];

        for (const id of ids) {
            const entry = WorkItemChildren.cache.get(WorkItemChildren.key(accountId, collectionName, id));
            if (!entry || isChildRemoved(entry)) continue;

            views.push({
                id: entry.id,
                state: entry.state,
                type: entry.type,
                title: entry.title,
                category: entry.category,
            });
        }

        const rank = (view: IChildView) => (isChildDone(view) ? 1 : 0);

        return views.sort((a, b) => rank(a) - rank(b) || a.id - b.id);
    }

    /** Test hook: puts known children into the cache without asking the server. */
    public static seed(
        accountId: string,
        collectionName: string,
        children: { id: number; state: string; title?: string; type?: string; category?: TChildCategory }[]
    ) {
        for (const child of children) {
            WorkItemChildren.cache.set(WorkItemChildren.key(accountId, collectionName, child.id), {
                id: child.id,
                state: child.state,
                type: child.type || "",
                title: child.title || "",
                category: child.category || "unknown",
                at: Date.now(),
            });
        }
    }

    /** Resolves the children that are unknown or stale. Never throws, never waits. */
    public static ensure(accountId: string, collectionName: string, ids: number[]) {
        const now = Date.now();
        const batchKey = [accountId, collectionName].join("|");
        let queued = 0;

        for (const id of ids) {
            const key = WorkItemChildren.key(accountId, collectionName, id);
            if (WorkItemChildren.loading.has(key)) continue;

            const cached = WorkItemChildren.cache.get(key);
            if (cached && now - cached.at < CHILD_TTL_MS) continue;

            const failed = WorkItemChildren.failedAt.get(key);
            if (failed !== undefined && now - failed < FAILED_RETRY_MS) continue;

            WorkItemChildren.loading.add(key);

            const batch = WorkItemChildren.queue.get(batchKey);
            if (batch) {
                batch.ids.add(id);
            } else {
                WorkItemChildren.queue.set(batchKey, { accountId, collectionName, ids: new Set([id]) });
            }

            queued++;
        }

        if (queued) WorkItemChildren.scheduleFlush();
    }

    /** Test hook: flushes the queued children now instead of on the next microtask. */
    public static async flushNow() {
        WorkItemChildren.flushScheduled = false;
        await WorkItemChildren.flush();
    }

    private static scheduleFlush() {
        if (WorkItemChildren.flushScheduled) return;

        WorkItemChildren.flushScheduled = true;
        //one microtask is enough to collect every row of a commit into a single request
        queueMicrotask(() => {
            if (!WorkItemChildren.flushScheduled) return;
            WorkItemChildren.flushScheduled = false;
            void WorkItemChildren.flush();
        });
    }

    private static async flush() {
        const batches = [...WorkItemChildren.queue.values()];
        WorkItemChildren.queue.clear();

        await Promise.all(
            batches.map((batch) => WorkItemChildren.load(batch.accountId, batch.collectionName, [...batch.ids]))
        );
    }

    private static async load(accountId: string, collectionName: string, ids: number[]) {
        try {
            const children = await getApi(accountId).workItem.getChildren(collectionName, ids);
            const categories = await WorkItemChildren.categoriesFor(accountId, collectionName, children);

            let changed = false;
            const returned = new Set<number>();

            for (const child of children) {
                returned.add(child.id);
                changed = WorkItemChildren.write(accountId, collectionName, child, categories.get(child.id)) || changed;
            }

            //a child that no longer comes back is deleted, so it must not hold the counter forever
            for (const id of ids) {
                if (returned.has(id)) continue;
                changed =
                    WorkItemChildren.write(
                        accountId,
                        collectionName,
                        { id, state: "", type: "", title: "", project: "" },
                        "Removed"
                    ) || changed;
            }

            for (const id of ids) WorkItemChildren.failedAt.delete(WorkItemChildren.key(accountId, collectionName, id));

            if (changed) WorkItemChildren.notify();
        } catch {
            //the row simply keeps waiting; the failure is retried after FAILED_RETRY_MS
            for (const id of ids)
                WorkItemChildren.failedAt.set(WorkItemChildren.key(accountId, collectionName, id), Date.now());
        } finally {
            for (const id of ids) WorkItemChildren.loading.delete(WorkItemChildren.key(accountId, collectionName, id));
        }
    }

    /** State category of every child, read once per work item type. */
    private static async categoriesFor(
        accountId: string,
        collectionName: string,
        children: IWorkItemChild[]
    ): Promise<Map<number, TChildCategory>> {
        const hrefs = new Map<string, Promise<Record<string, string>>>();
        const result = new Map<number, TChildCategory>();

        for (const child of children) {
            const href = WorkItemChildren.typeHref(collectionName, child);
            if (href && !hrefs.has(href)) hrefs.set(href, WorkItemChildren.categoryMap(accountId, href));
        }

        const maps = new Map<string, Record<string, string>>();
        for (const [href, pending] of hrefs) {
            maps.set(href, await pending);
        }

        for (const child of children) {
            const map = maps.get(WorkItemChildren.typeHref(collectionName, child));
            const category = map?.[child.state];

            result.set(
                child.id,
                category === "Proposed" ||
                    category === "InProgress" ||
                    category === "Resolved" ||
                    category === "Completed" ||
                    category === "Removed"
                    ? category
                    : "unknown"
            );
        }

        return result;
    }

    /**
     * `{collection}/{project}/_apis/wit/workItemTypes/{type}`, the states of that type.
     * The project is taken from the child itself: a field-restricted `workitemsbatch` response
     * carries no project in its `url`.
     */
    private static typeHref(collectionName: string, child: IWorkItemChild): string {
        if (!child.project || !child.type) return "";

        return [
            collectionName,
            encodeURIComponent(child.project),
            "_apis/wit/workItemTypes",
            encodeURIComponent(child.type),
        ]
            .filter((segment) => !!segment)
            .join("/");
    }

    private static categoryMap(accountId: string, href: string): Promise<Record<string, string>> {
        let pending = WorkItemChildren.categories.get(href);

        if (!pending) {
            pending = getApi(accountId)
                .workItemType.getByHref(href)
                .then((type) => {
                    const map: Record<string, string> = {};
                    for (const state of type?.states || []) map[state.name] = state.category;
                    return map;
                })
                //an unreadable type falls back to the standard state names
                .catch(() => ({}));

            WorkItemChildren.categories.set(href, pending);
        }

        return pending;
    }

    private static write(
        accountId: string,
        collectionName: string,
        child: IWorkItemChild,
        category: TChildCategory = "unknown"
    ): boolean {
        const key = WorkItemChildren.key(accountId, collectionName, child.id);
        const previous = WorkItemChildren.cache.get(key);

        WorkItemChildren.cache.set(key, {
            id: child.id,
            state: child.state,
            type: child.type,
            title: child.title,
            category,
            at: Date.now(),
        });

        //only a visible change has to repaint the rows
        return (
            !previous ||
            previous.category !== category ||
            previous.state !== child.state ||
            previous.title !== child.title
        );
    }

    private static notify() {
        [...WorkItemChildren.listeners].forEach((listener) => {
            try {
                listener();
            } catch (e) {
                console.error("Work item children listener failed:", e);
            }
        });
    }
}
