import { Query } from "../../../models/query";
import { WorkItem } from "../../../models/work-item";
import { IApiClientParams } from "../create";
import { Loader } from "../loader";
import {
    CHILD_FIELDS,
    IQueryResult,
    IResponseWorkItem,
    IResponseWorkItemChild,
    IValue,
    IWorkItemChild,
    IWorkItemShort,
} from "../types";
import { createWorkItemTypeLoaders } from "./work-item-type";
import Differences from "../../../helpers/Differences";
import Lists from "../../../helpers/Lists";
import QueryHelper from "../../../helpers/Query";
import { mapWithConcurrency } from "../../../helpers/concurrency";
import { initialExpandedIds, parseHierarchy, visibleHierarchyNodes } from "../../../helpers/work-item-tree";
import { hierarchyKey, useDataStore, type IQueryHierarchy } from "../../../zustand/data";
import { useSettingsStore } from "../../../zustand/settings";

/**
 * The batch requests that fill one block, in flight at once. Chromium opens a connection per
 * request, and a burst of them makes this TFS answer with `ERR_HTTP_1_1_REQUIRED`.
 */
const BATCH_CONCURRENCY = 4;

export function createWorkItemLoaders(
    params: IApiClientParams,
    loader: Loader,
    workItemTypeLoaders: ReturnType<typeof createWorkItemTypeLoaders>
) {
    return {
        async getByQuery(
            query: Query
        ): Promise<{ workItems: WorkItem[]; hiddenCount: number; hierarchy?: IQueryHierarchy }> {
            const queryResult = query.queryId.startsWith("___permawatch")
                ? null
                : await loader<IQueryResult>(
                      query.collectionName +
                          "/" +
                          query.teamId +
                          "/_apis/wit/wiql/" +
                          query.queryId +
                          "?api-version=5.1"
                  );

            //if query was deleted
            if (queryResult?.errorCode === 600288) {
                QueryHelper.delete(query);
                return { workItems: [], hiddenCount: 0 };
            }

            if (queryResult?.message && queryResult.errorCode !== undefined) {
                throw new Error(queryResult.message);
            }

            //a hierarchical query returns its items nested: only the levels that are open are
            //worth loading, the rest waits for the user to unfold it
            if (queryResult?.queryResultType === "workItemLink") {
                return this.getHierarchyByQuery(query, queryResult);
            }

            const workItemsShort = getWorkItemsByQueryType(queryResult, query);

            const workItemsAll = await this.getList(workItemsShort, query);

            const workItemsFiltered = workItemsAll
                .filter((x) => x !== null)
                .filter((x) => x?._list !== "hidden") as WorkItem[];

            const hiddenCount = workItemsAll.filter((x) => x?._list === "hidden").length;

            Differences.put(query, workItemsFiltered);

            return { workItems: workItemsFiltered, hiddenCount };
        },
        /**
         * Loads the items of a hierarchical query: the whole tree comes from its links, but only
         * the roots and the levels the user unfolded are fetched, one `workitemsbatch` chunk each.
         */
        async getHierarchyByQuery(
            query: Query,
            queryResult: IQueryResult
        ): Promise<{ workItems: WorkItem[]; hiddenCount: number; hierarchy: IQueryHierarchy }> {
            const nodes = parseHierarchy(queryResult.workItemRelations);

            const stored = useDataStore.getState().hierarchies[hierarchyKey(query)];
            const expanded = new Set(stored ? stored.expanded : initialExpandedIds(nodes));
            const visible = visibleHierarchyNodes(nodes, expanded);

            const workItemsAll = await this.getList(
                visible.map((node) => ({
                    id: node.id,
                    collection: query.collectionName,
                    depth: node.depth,
                    parentId: node.parentId,
                    hasChildren: node.hasChildren,
                })),
                query
            );

            const workItemsFiltered = workItemsAll.filter((x) => x !== null).filter((x) => x?._list !== "hidden");
            const hiddenCount = workItemsAll.filter((x) => x?._list === "hidden").length;

            Differences.put(query, workItemsFiltered);

            return {
                workItems: workItemsFiltered,
                hiddenCount,
                hierarchy: { nodes, expanded: [...expanded] },
            };
        },
        async getOne({ id, collection }: IWorkItemShort, query: Query): Promise<WorkItem | null> {
            const workItemResponse = await loader<IResponseWorkItem>(
                collection + "/_apis/wit/workItems/" + id + "?api-version=5.1&$expand=all"
            );

            if (!workItemResponse.id) {
                Lists.deleteFromList(params.getAccountId(), "permawatch", id, collection);
                return null;
            }

            const workItemType = await workItemTypeLoaders.getTypeInfo(workItemResponse);

            return new WorkItem(workItemResponse, query, workItemType);
        },
        async updateState(workItem: WorkItem, newState: string, query: Query): Promise<WorkItem> {
            const workItemResponse = await loader<IResponseWorkItem>(
                workItem._collectionName + "/_apis/wit/workItems/" + workItem.id + "?api-version=5.1",
                {
                    method: "PATCH",
                    contentType: "application/json-patch+json",
                    body: JSON.stringify([{ op: "add", path: "/fields/System.State", value: newState }]),
                }
            );

            const workItemType = await workItemTypeLoaders.getTypeInfo(workItemResponse);

            const updated = new WorkItem(workItemResponse, query, workItemType);
            //the PATCH response carries no relations, so the attached pull requests, the branches
            //and the children would disappear from the row until the next refresh
            updated.prRefs = workItem.prRefs;
            updated.branchRefs = workItem.branchRefs;
            updated.childIds = workItem.childIds;
            //and the row would lose its place in a hierarchical block
            updated.depth = workItem.depth;
            updated.parentId = workItem.parentId;
            updated.hasChildren = workItem.hasChildren;

            return updated;
        },
        async getList(list: IWorkItemShort[], query: Query): Promise<WorkItem[]> {
            const collections = list.map((x) => x.collection).filter((i, v, a) => a.indexOf(i) === v);

            const batches = collections.flatMap((collection) => {
                const ids = list.filter((l) => l.collection === collection).map((l) => l.id);
                const chunkedIds: number[][] = [];
                for (let i = 0; i < ids.length; i += 200) {
                    chunkedIds.push(ids.slice(i, i + 200));
                }

                return chunkedIds.map((ids) => ({ collection, ids }));
            });

            //a query of a big project is a hundred-odd batches: a few at a time, not all at
            //once, or the host answers part of the burst with ERR_HTTP_1_1_REQUIRED
            const workItemResponses = await mapWithConcurrency(batches, BATCH_CONCURRENCY, ({ collection, ids }) =>
                loader<IValue<IResponseWorkItem[]>>(collection + "/_apis/wit/workitemsbatch?api-version=5.1", {
                    method: "POST",
                    body: JSON.stringify({
                        ids,
                        //relations carry the attached pull requests (`vstfs:///Git/PullRequestId/...`)
                        $expand: "all",
                    }),
                }).then((resp) => {
                    if (resp?.message) throw new Error(resp.message);
                    return resp;
                })
            );

            const allResponses = workItemResponses.flatMap((x) => x.value).filter((wir) => wir?.id && wir?.fields);

            const workItemTypes = await Promise.all(allResponses.map((wir) => workItemTypeLoaders.getTypeInfo(wir)));

            //the tree position comes from the query result, which the batch responses know nothing about
            const hierarchy = new Map<number, IWorkItemShort>();
            for (const short of list) {
                if (short.depth === undefined || hierarchy.has(short.id)) continue;
                hierarchy.set(short.id, short);
            }

            const items = allResponses.map((wir, index) => {
                const item = new WorkItem(wir, query, workItemTypes[index]);
                const node = hierarchy.get(item.id);
                if (node) {
                    item.depth = node.depth ?? 0;
                    item.parentId = node.parentId ?? null;
                    item.hasChildren = !!node.hasChildren;
                }
                return item;
            });

            //keep the order of the query: a hierarchical block reads top to bottom, and a flat
            //one is sorted by the block itself, while the batch does not promise any order
            const positions = new Map<number, number>();
            list.forEach((short, index) => {
                if (!positions.has(short.id)) positions.set(short.id, index);
            });

            return items.sort(
                (a, b) =>
                    (positions.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (positions.get(b.id) ?? Number.MAX_SAFE_INTEGER)
            );
        },
        /**
         * Reads the state of the children of the work items of a block.
         *
         * The ids come from the relations the parent response already carries, so this only adds
         * the state of each child: three fields, no relations, roughly 300 bytes per item.
         */
        async getChildren(collectionName: string, ids: number[]): Promise<IWorkItemChild[]> {
            const unique = [...new Set(ids)].filter((id) => Number.isInteger(id) && id > 0);
            if (!unique.length) return [];

            const chunks: number[][] = [];
            for (let i = 0; i < unique.length; i += 200) {
                chunks.push(unique.slice(i, i + 200));
            }

            const responses = await mapWithConcurrency(chunks, BATCH_CONCURRENCY, (chunk) =>
                loader<IValue<IResponseWorkItemChild[]>>(collectionName + "/_apis/wit/workitemsbatch?api-version=5.1", {
                    method: "POST",
                    body: JSON.stringify({ ids: chunk, fields: CHILD_FIELDS }),
                }).then((resp) => {
                    if (resp?.message && resp.errorCode !== undefined) throw new Error(resp.message);
                    return resp;
                })
            );

            return responses
                .flatMap((resp) => resp?.value || [])
                .filter((item) => !!item?.id)
                .map((item) => ({
                    id: item.id,
                    state: item.fields?.["System.State"] || "",
                    type: item.fields?.["System.WorkItemType"] || "",
                    title: item.fields?.["System.Title"] || "",
                    project: item.fields?.["System.TeamProject"] || "",
                }));
        },
    };
}

function getWorkItemsByQueryType(queryResult: IQueryResult | null, query: Query): IWorkItemShort[] {
    if (queryResult === null) {
        return query.queryId.startsWith("___permawatch")
            ? useSettingsStore
                  .getState()
                  .lists.permawatch.filter((x) => x.accountId === query.accountId)
                  .map((x) => ({
                      id: x.id,
                      collection: x.collection || "",
                  }))
            : [];
    }

    if (queryResult.queryType === "flat")
        return queryResult.workItems.map((wi) => ({ id: wi.id, collection: query.collectionName }));

    if (queryResult.workItemRelations) {
        return queryResult.workItemRelations
            .map((wir) => wir.target)
            .filter((x) => !!x)
            .map((x) => ({ id: x.id, collection: query.collectionName }));
    }

    return [];
}
