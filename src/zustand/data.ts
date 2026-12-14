import { create } from "zustand";
import Platform from "../helpers/Platform";
import { persistToLocalStorage } from "../helpers/safe-storage";
import type { IHierarchyNode } from "../helpers/work-item-tree";
import { Query } from "../models/query";
import { WorkItem } from "../models/work-item";
import { PullRequest } from "../models/pull-request";
import { createLogger } from "./logger";

/** The tree of a hierarchical query: the whole structure and the levels that are open. */
export interface IQueryHierarchy {
    nodes: IHierarchyNode[];
    expanded: number[];
}

/** Hierarchies are per query, not per account: two accounts can hold the same query id. */
export function hierarchyKey(query: Query): string {
    return [query.accountId, query.queryId].join("|");
}

export interface DataStore {
    workItems: WorkItem[];
    hierarchies: Record<string, IQueryHierarchy | undefined>;
    changesCollection: Record<string, boolean | undefined>;
    prChangesCollection: Record<string, boolean | undefined>;
    setChangesCollection: (changesCollection: Record<string, boolean | undefined>) => void;
    setChangesCollectionItem: (workItem: WorkItem, hasChanges: boolean) => void;
    clearChangesCollection: () => void;
    setPrChangesCollectionItem: (pr: PullRequest, hasChanges: boolean) => void;
    clearPrChangesCollection: () => void;
    setWorkItemsForQuery: (query: Query, items: WorkItem[]) => void;
    getWorkItemsForQuery: (query: Query) => WorkItem[];
    setHierarchy: (query: Query, hierarchy: IQueryHierarchy) => void;
    setHierarchyExpanded: (query: Query, expanded: number[]) => void;
}

export const useDataStore = create<DataStore>()(
    createLogger("useDataStore", "#e67e22", (set, get) => {
        return {
            workItems: [],
            hierarchies: {},
            changesCollection: {},
            prChangesCollection: {},

            setChangesCollection(changesCollection) {
                Platform.current.updateTrayIconDot(!!Object.values(changesCollection || {}).filter((x) => !!x).length);
                set({ changesCollection });
            },

            setChangesCollectionItem(workItem, hasChanges) {
                const changesCollection = { ...get().changesCollection };
                changesCollection[workItem.id] = hasChanges ? true : undefined;
                persistToLocalStorage("WIChangesCollection", changesCollection);
                Platform.current.updateTrayIconDot(!!Object.values(changesCollection || {}).filter((x) => !!x).length);
                set({ changesCollection });
            },

            clearChangesCollection() {
                persistToLocalStorage("WIChangesCollection", {});
                Platform.current.updateTrayIconDot(false);
                set({ changesCollection: {} });
            },

            setPrChangesCollectionItem(pr, hasChanges) {
                const prChangesCollection = { ...get().prChangesCollection };
                prChangesCollection[pr.id] = hasChanges ? true : undefined;
                persistToLocalStorage("PRChangesCollection", prChangesCollection);
                set({ prChangesCollection });
            },

            clearPrChangesCollection() {
                persistToLocalStorage("PRChangesCollection", {});
                set({ prChangesCollection: {} });
            },

            setWorkItemsForQuery(query, items) {
                const workItems = get().workItems.filter((wi) => wi._queryId !== query.queryId);
                set({ workItems: [...workItems, ...items] });
            },

            getWorkItemsForQuery(query) {
                return get().workItems.filter((wi) => wi._queryId === query.queryId);
            },

            setHierarchy(query, hierarchy) {
                set({ hierarchies: { ...get().hierarchies, [hierarchyKey(query)]: hierarchy } });
            },

            /** Opens or closes a level: its children stay loaded until the next refresh. */
            setHierarchyExpanded(query, expanded) {
                const key = hierarchyKey(query);
                const current = get().hierarchies[key];
                if (!current) return;

                set({ hierarchies: { ...get().hierarchies, [key]: { ...current, expanded } } });
            },
        };
    })
);
