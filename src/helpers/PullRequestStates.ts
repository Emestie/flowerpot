import { getApi } from "../api/client";
import { IPullRequestRef } from "../modules/api-client/types";
import { PullRequest } from "../models/pull-request";

/** What a single attached pull request means for the indicator. */
export type TPullRequestState = "landed" | "active" | "rejected" | "abandoned";

/** What the indicator of a work item shows, "worst wins" over all of its pull requests. */
export type TPullRequestIndicator = "red" | "yellow" | "green" | undefined;

interface IStateEntry {
    state: TPullRequestState;
    url: string;
    title: string;
    at: number;
}

export interface IPullRequestStateView {
    ref: IPullRequestRef;
    state: TPullRequestState;
    url: string;
    title: string;
}

/** A completed or abandoned request never changes again, so it is fetched once per session. */
const TERMINAL_STATES: TPullRequestState[] = ["landed", "abandoned"];

/** How long an active pull request may be shown before it is fetched again. */
const ACTIVE_TTL_MS = 5 * 60 * 1000;

/** A failed request is retried no more often than this. */
const FAILED_RETRY_MS = 60 * 1000;

/**
 * How many pull request states may be in flight at once. A block of a big project asks for
 * one request per attached request, and a thousand of them at once makes Chromium fail the
 * whole batch with a network error of its own; the queue drains a few at a time.
 */
const MAX_REQUESTS_IN_FLIGHT = 4;

/** Azure DevOps "rejected" vote; -5 ("waiting for author") keeps the request active. */
const REJECTED_VOTE = -10;

const isTerminal = (state: TPullRequestState) => TERMINAL_STATES.includes(state);

/**
 * Reads the indicator state of a single pull request.
 * An abandoned pull request is ignored on purpose: it says nothing about the fix being in.
 */
export function stateOfPullRequest(pullRequest: { status: string; reviewers: { vote: number }[] }): TPullRequestState {
    if (pullRequest.status === "abandoned") return "abandoned";
    if (pullRequest.status === "completed") return "landed";
    if ((pullRequest.reviewers || []).some((reviewer) => reviewer.vote <= REJECTED_VOTE)) return "rejected";
    return "active";
}

/**
 * Combines the states of every pull request attached to one work item.
 * Rejected wins over active, active wins over landed, abandoned requests are skipped:
 * green therefore means "every attached pull request has landed".
 */
export function aggregatePullRequestStates(states: TPullRequestState[]): TPullRequestIndicator {
    const linked = states.filter((state) => state !== "abandoned");
    if (!linked.length) return undefined;
    if (linked.includes("rejected")) return "red";
    if (linked.includes("active")) return "yellow";
    return "green";
}

/**
 * Session cache of the state of every pull request seen on a work item.
 *
 * The pull request block already fetches the active requests of the enabled projects, so its
 * results are seeded here for free; only requests it does not know (finished ones, other
 * projects, block disabled) are fetched by `ensure`, once each for terminal states.
 */
export default class PullRequestStates {
    private static cache = new Map<string, IStateEntry>();
    private static loading = new Set<string>();
    private static failedAt = new Map<string, number>();
    private static listeners = new Set<() => void>();
    private static queue: { accountId: string; collectionName: string; ref: IPullRequestRef; key: string }[] = [];
    private static inFlight = 0;

    public static subscribe = (listener: () => void): (() => void) => {
        PullRequestStates.listeners.add(listener);
        return () => {
            PullRequestStates.listeners.delete(listener);
        };
    };

    /** Test hook: forgets everything, including the pending requests. */
    public static reset() {
        PullRequestStates.cache.clear();
        PullRequestStates.loading.clear();
        PullRequestStates.failedAt.clear();
        PullRequestStates.listeners.clear();
        PullRequestStates.queue = [];
        PullRequestStates.inFlight = 0;
    }

    public static key(accountId: string, ref: IPullRequestRef): string {
        return [accountId, (ref.projectId || "").toLowerCase(), (ref.repoId || "").toLowerCase(), ref.prId].join("|");
    }

    public static get(accountId: string, ref: IPullRequestRef): TPullRequestState | undefined {
        return PullRequestStates.cache.get(PullRequestStates.key(accountId, ref))?.state;
    }

    /** The states of the given refs in order, as a value React can compare between renders. */
    public static snapshot(accountId: string, refs: IPullRequestRef[]): string {
        return refs.map((ref) => PullRequestStates.get(accountId, ref) || "-").join(",");
    }

    public static describe(accountId: string, refs: IPullRequestRef[]): IPullRequestStateView[] {
        const views: IPullRequestStateView[] = [];

        for (const ref of refs) {
            const entry = PullRequestStates.cache.get(PullRequestStates.key(accountId, ref));
            if (!entry) continue;
            views.push({ ref, state: entry.state, url: entry.url, title: entry.title });
        }

        return views;
    }

    /**
     * Takes over the pull request list the PR block just fetched.
     * Seeding is free: these requests are already in memory, so `ensure` will not ask again.
     */
    public static seed(accountId: string, pullRequests: PullRequest[]) {
        let changed = false;

        for (const pullRequest of pullRequests) {
            changed =
                PullRequestStates.write(
                    accountId,
                    { projectId: pullRequest.projectId, repoId: pullRequest.repoId, prId: pullRequest.id },
                    stateOfPullRequest(pullRequest),
                    pullRequest.url,
                    pullRequest.title
                ) || changed;
        }

        if (changed) PullRequestStates.notify();
    }

    /** Resolves the refs that are unknown, stale or not terminal yet. Never throws, never waits. */
    public static ensure(accountId: string, collectionName: string, refs: IPullRequestRef[]) {
        const now = Date.now();
        let queued = false;

        for (const ref of refs) {
            const key = PullRequestStates.key(accountId, ref);
            const cached = PullRequestStates.cache.get(key);

            if (cached) {
                if (isTerminal(cached.state)) continue;
                if (now - cached.at < ACTIVE_TTL_MS) continue;
            }

            if (PullRequestStates.loading.has(key)) continue;

            const failed = PullRequestStates.failedAt.get(key);
            if (failed !== undefined && now - failed < FAILED_RETRY_MS) continue;

            PullRequestStates.loading.add(key);
            PullRequestStates.queue.push({ accountId, collectionName, ref, key });
            queued = true;
        }

        if (queued) PullRequestStates.pump();
    }

    /** Starts the queued requests until the pool is full; every finished one starts the next. */
    private static pump() {
        while (PullRequestStates.inFlight < MAX_REQUESTS_IN_FLIGHT && PullRequestStates.queue.length) {
            const job = PullRequestStates.queue.shift();
            if (!job) break;

            PullRequestStates.inFlight++;

            PullRequestStates.load(job.accountId, job.collectionName, job.ref, job.key).finally(() => {
                PullRequestStates.loading.delete(job.key);
                PullRequestStates.inFlight--;
                PullRequestStates.pump();
            });
        }
    }

    private static async load(accountId: string, collectionName: string, ref: IPullRequestRef, key: string) {
        try {
            const pullRequest = await getApi(accountId).pullRequest.getByRef(collectionName, ref);
            PullRequestStates.failedAt.delete(key);

            const changed = PullRequestStates.write(
                accountId,
                ref,
                stateOfPullRequest(pullRequest),
                pullRequest.url,
                pullRequest.title
            );

            if (changed) PullRequestStates.notify();
        } catch {
            //the row simply keeps waiting; the failure is retried after FAILED_RETRY_MS
            PullRequestStates.failedAt.set(key, Date.now());
        }
    }

    private static write(
        accountId: string,
        ref: IPullRequestRef,
        state: TPullRequestState,
        url: string,
        title: string
    ): boolean {
        const key = PullRequestStates.key(accountId, ref);
        const previous = PullRequestStates.cache.get(key);

        PullRequestStates.cache.set(key, { state, url, title, at: Date.now() });

        //only a state change (not a refresh of the same state) has to repaint the rows
        return !previous || previous.state !== state;
    }

    private static notify() {
        [...PullRequestStates.listeners].forEach((listener) => {
            try {
                listener();
            } catch (e) {
                console.error("Pull request state listener failed:", e);
            }
        });
    }
}
