import { useMemo, useState } from "react";
import { Icon } from "../../ui/icon";
import { Table } from "../../ui/table";
import { CardGroup } from "../../ui/card";
import { Message } from "../../ui/message";
import { getApi } from "../../api/client";
import CloudAdo from "../../helpers/CloudAdo";
import Lists from "../../helpers/Lists";
import Platform from "../../helpers/Platform";
import QueryHelper from "../../helpers/Query";
import { buildTreeRows, collapsedHierarchyIds } from "../../helpers/work-item-tree";
import { useQueryLoader } from "../../hooks/useQueryLoader";
import { useIsMobile } from "../../hooks/useIsMobile";
import { Query } from "../../models/query";
import { WorkItem } from "../../models/work-item";
import { s } from "../../values/Strings";
import { useAppStore } from "../../zustand/app";
import { hierarchyKey, useDataStore } from "../../zustand/data";
import { useSettingsStore } from "../../zustand/settings";
import { CollapsibleBlock } from "../CollapsibleBlock";
import { FilterToggleButton } from "../FilterToggleButton";
import { WorkItemRow } from "./WorkItemRow";
import { WorkItemCard } from "./WorkItemCard";
import { WorkItemsTree } from "./work-items-tree";
import { useFilteredWorkItems } from "./use-filtered-work-items";

interface IProps {
    query: Query;
}

export function WorkItemsBlock({ query }: IProps) {
    const { isLoading, routineStart, errorMessage, hiddenCount } = useQueryLoader(query);
    const accounts = useSettingsStore((state) => state.accounts);
    const sortPattern = useSettingsStore((state) => state.sortPattern);
    const tableScale = useSettingsStore((state) => state.tableScale);
    const showEmptyQueries = useSettingsStore((state) => state.showEmptyQueries);
    const enableQueryColorCode = useSettingsStore((state) => state.enableQueryColorCode);
    const mineOnTop = useSettingsStore((state) => state.mineOnTop);
    const showMineOnly = useAppStore((state) => state.showMineOnly);
    const filteredTypes = query.filteredTypes || [];
    const filteredStatuses = query.filteredStatuses || [];
    const isMobile = useIsMobile();

    const setWorkItemsForQuery = useDataStore((state) => state.setWorkItemsForQuery);

    const workItems = useFilteredWorkItems(query);

    //a hierarchical block keeps the whole tree of the query and loads the levels that are open,
    //so the items in the store are only a slice of it
    const hierarchy = useDataStore((state) => state.hierarchies[hierarchyKey(query)]);
    const setHierarchyExpanded = useDataStore((state) => state.setHierarchyExpanded);
    const isHierarchical = !!hierarchy?.nodes.length;

    const [loadingNodes, setLoadingNodes] = useState<ReadonlySet<number>>(() => new Set());
    const [treeError, setTreeError] = useState<string | null>(null);

    const availableTypes = useMemo(() => {
        const types = new Map<string, string | undefined>();
        workItems.forEach((wi) => {
            if (wi.type && !types.has(wi.type)) {
                types.set(wi.type, wi.typeIconUrl);
            }
        });
        return Array.from(types.entries())
            .map(([type, url]) => ({ type, url }))
            .sort((a, b) => a.type.localeCompare(b.type));
    }, [workItems]);

    const availableStatuses = useMemo(() => {
        const statuses = new Map<string, string | undefined>();
        workItems.forEach((wi) => {
            if (wi.state && !statuses.has(wi.state)) {
                statuses.set(wi.state, wi.stateColor);
            }
        });
        return Array.from(statuses.entries())
            .map(([state, color]) => ({ state, color }))
            .sort((a, b) => a.state.localeCompare(b.state));
    }, [workItems]);

    const isPermawatch = query.queryId.startsWith("___permawatch");
    const totalItemsCount = workItems
        .filter((wi) => !filteredTypes.includes(wi.type))
        .filter((wi) => !filteredStatuses.includes(wi.state))
        .filter((wi) => !Lists.isIn(query.accountId, "hidden", query.collectionName, wi.id, wi.rev)).length;
    const redItemsCount = workItems
        .filter((wi) => !filteredTypes.includes(wi.type))
        .filter((wi) => !filteredStatuses.includes(wi.state))
        .filter((wi) => !Lists.isIn(query.accountId, "hidden", query.collectionName, wi.id, wi.rev))
        .filter((wi) => wi.isRed).length;

    //a hierarchical block holds a slice of its tree, so the counter says "loaded / all" instead
    //of passing the loaded items off as the whole query
    const totalCounter =
        isHierarchical && hierarchy && hierarchy.nodes.length > totalItemsCount
            ? `${totalItemsCount} / ${hierarchy.nodes.length}`
            : totalItemsCount;

    const onOpenQueryInBrowser = () => {
        let q = query;
        if (!q.queryPath) return;

        const accountUrl = accounts.find((x) => x.id === query.accountId)?.url;
        if (!accountUrl) return;

        //on ADO Services the query is opened by id: the TFS-style "_workItems?path="
        //hub only lives behind a redirect, while "_queries/query/{id}" is canonical
        if (CloudAdo.isCloudUrl(accountUrl)) {
            Platform.current.openUrl(
                CloudAdo.canonicalizeUrl(accountUrl) + q.teamName + "/_queries/query/" + q.queryId
            );
            return;
        }

        let encodedPath = encodeURI(q.queryPath).replace("/", "%2F").replace("&", "%26");

        const qurl = `${accountUrl + q.collectionName}/${q.teamName}/_workItems?path=${encodedPath}&_a=query`;
        Platform.current.openUrl(qurl);
    };

    const getSortPattern = () => {
        switch (sortPattern) {
            case "assignedto":
                return sortPatternAssignedTo;
            case "id":
                return sortPatternId;
            case "query":
                return sortPatternQuery;
            default:
                return sortPatternDefault;
        }
    };

    const sortByLists = (a: WorkItem, b: WorkItem) => {
        if (a._list === "deferred" && b._list !== "deferred") return 1;
        else if (a._list !== "deferred" && b._list === "deferred") return -1;

        if (a._list === "pinned" && b._list !== "pinned") return -1;
        else if (a._list !== "pinned" && b._list === "pinned") return 1;

        if (mineOnTop) {
            if (a._isMine && !b._isMine) return -1;
            else if (!a._isMine && b._isMine) return 1;
        }

        return undefined;
    };

    const sortPatternQuery = (a: WorkItem, b: WorkItem) => {
        let listRes = sortByLists(a, b);
        if (listRes) return listRes;

        return 0;
    };

    const sortPatternDefault = (a: WorkItem, b: WorkItem) => {
        let listRes = sortByLists(a, b);
        if (listRes) return listRes;

        if ((a.priority ?? 99) < (b.priority ?? 99)) return -1;
        else if ((a.priority ?? 99) > (b.priority ?? 99)) return 1;

        if (a.createdDate < b.createdDate) return -1;
        else return 1;
    };

    const sortPatternAssignedTo = (a: WorkItem, b: WorkItem) => {
        let listRes = sortByLists(a, b);
        if (listRes) return listRes;

        if (a.assignedTo < b.assignedTo) return -1;
        else if (a.assignedTo > b.assignedTo) return 1;

        if (a.createdDate < b.createdDate) return -1;
        else return 1;
    };

    const sortPatternId = (a: WorkItem, b: WorkItem) => {
        let listRes = sortByLists(a, b);
        if (listRes) return listRes;

        if (a.id < b.id) return -1;
        else return 1;
    };

    const updateWorkItems = (wi: WorkItem) => {
        //replace in place: a hierarchical block reads the order of the array as the tree order,
        //and moving an updated item to the end of it would drop the row out of its subtree
        const newList = [...workItems];
        const index = newList.findIndex((w) => w.id === wi.id);
        if (index >= 0) newList[index] = wi;
        else newList.push(wi);
        setWorkItemsForQuery(query, newList);
    };

    const refreshBlock = () => {
        routineStart();
    };

    const isVisibleRow = (wi: WorkItem) =>
        (showMineOnly ? wi._isMine : true) &&
        !Lists.isIn(query.accountId, "hidden", query.collectionName, wi.id, wi.rev) &&
        !filteredTypes.includes(wi.type) &&
        !filteredStatuses.includes(wi.state);

    const itemById = new Map(workItems.map((wi) => [wi.id, wi]));
    const expandedIds = new Set(hierarchy?.expanded || []);

    /**
     * The rows of a hierarchical block, each with the depth of its indent.
     *
     * They come from the tree of the query, not from the loaded items: the nodes of a closed
     * level are known, but their items are not fetched until the level is opened. The order is
     * the order of the query itself, because any sort pattern would put a child above its parent.
     */
    const treeRows = isHierarchical
        ? buildTreeRows(
              hierarchy!.nodes,
              (node) => {
                  const item = itemById.get(node.id);
                  return !!item && isVisibleRow(item);
              },
              collapsedHierarchyIds(hierarchy!.nodes, expandedIds)
          ).map((row) => ({ item: itemById.get(row.item.id) as WorkItem, depth: row.depth }))
        : [];

    const flatNodes = isHierarchical ? [] : [...workItems].sort(getSortPattern()).filter(isVisibleRow);

    /**
     * Opens a level, fetching the items of its children if they are not in the store yet.
     * A closed level keeps nothing but the ids of the tree, which is what keeps a query of a
     * big project from loading its thousands of items at once.
     */
    const toggleTreeNode = (id: number) => {
        if (!hierarchy) return;

        const expanded = new Set(hierarchy.expanded);

        if (expanded.has(id)) {
            expanded.delete(id);
            setHierarchyExpanded(query, [...expanded]);
            return;
        }

        expanded.add(id);
        setHierarchyExpanded(query, [...expanded]);

        //the level may already be loaded: folding and unfolding within one refresh costs nothing
        const knownIds = new Set(
            useDataStore
                .getState()
                .getWorkItemsForQuery(query)
                .map((wi) => wi.id)
        );
        const missing = hierarchy.nodes.filter((node) => node.parentId === id && !knownIds.has(node.id));
        if (!missing.length) return;

        setLoadingNodes((current) => new Set(current).add(id));

        getApi(query.accountId)
            .workItem.getList(
                missing.map((node) => ({
                    id: node.id,
                    collection: query.collectionName,
                    depth: node.depth,
                    parentId: node.parentId,
                    hasChildren: node.hasChildren,
                })),
                query
            )
            .then((loaded) => {
                //a refresh could have loaded the same items while the level was opening
                const current = useDataStore.getState().getWorkItemsForQuery(query);
                const known = new Set(current.map((wi) => wi.id));

                setWorkItemsForQuery(query, [...current, ...loaded.filter((wi) => !known.has(wi.id))]);
                setTreeError(null);
            })
            .catch((e: any) => {
                //close the level again, so the click can simply be repeated
                const currentExpanded = useDataStore.getState().hierarchies[hierarchyKey(query)]?.expanded || [];
                setHierarchyExpanded(
                    query,
                    currentExpanded.filter((expandedId) => expandedId !== id)
                );
                setTreeError(e.message);
            })
            .finally(() => {
                setLoadingNodes((current) => {
                    const next = new Set(current);
                    next.delete(id);
                    return next;
                });
            });
    };

    const flatElements = flatNodes.map((wi) =>
        isMobile ? (
            <WorkItemCard key={wi.id} query={query} item={wi} isPermawatch={isPermawatch} onUpdate={updateWorkItems} />
        ) : (
            <WorkItemRow key={wi.id} query={query} item={wi} isPermawatch={isPermawatch} onUpdate={updateWorkItems} />
        )
    );

    const getTableSize = () => {
        return tableScale === 1 ? undefined : tableScale === 2 ? "large" : "small";
    };

    if (query.empty && !showEmptyQueries) {
        return null;
    }

    return (
        <CollapsibleBlock
            id={`${query.accountId}-${query.queryId}`}
            caption={query.queryName}
            accountId={query.accountId}
            subcaption={query.teamName}
            subcaptionTooltip={CloudAdo.getCollectionDisplayName(
                accounts.find((x) => x.id === query.accountId)?.url,
                query.collectionName
            )}
            enableColorCode={!isPermawatch && enableQueryColorCode}
            isCollapseEnabled={!!workItems.length}
            isLoading={isLoading}
            iconComponent={isPermawatch ? <Icon name="eye" /> : null}
            counters={{
                total: { count: totalCounter },
                red: { count: redItemsCount, color: "red" },
                hidden: { count: hiddenCount, basic: true },
            }}
            status={!totalItemsCount && !isLoading && !errorMessage ? "done" : errorMessage ? "error" : undefined}
            rightBlock={
                <div className="right-block-wi">
                    {!!query.queryPath && (
                        <span title={s("openExternal")} className="externalLink" onClick={onOpenQueryInBrowser}>
                            <Icon size="small" name="external share" />
                        </span>
                    )}
                    {!isLoading && (
                        <span title={s("refresh")} className="externalLink" onClick={refreshBlock}>
                            <Icon size="small" name="refresh" />
                        </span>
                    )}
                    {availableTypes.map((t) => (
                        <FilterToggleButton
                            key={t.type}
                            label={t.type}
                            hintPrefix={s("filterTypePrefix")}
                            checked={!filteredTypes.includes(t.type)}
                            onChange={() => {
                                if (filteredTypes.includes(t.type)) {
                                    QueryHelper.updateFilteredTypes(
                                        query,
                                        filteredTypes.filter((x) => x !== t.type)
                                    );
                                } else {
                                    QueryHelper.updateFilteredTypes(query, [...filteredTypes, t.type]);
                                }
                            }}
                            imgUrl={t.url}
                        />
                    ))}
                    {availableStatuses.map((st) => (
                        <FilterToggleButton
                            key={st.state}
                            label={st.state}
                            hintPrefix={s("filterStatusPrefix")}
                            checked={!filteredStatuses.includes(st.state)}
                            onChange={() => {
                                if (filteredStatuses.includes(st.state)) {
                                    QueryHelper.updateFilteredStatuses(
                                        query,
                                        filteredStatuses.filter((x) => x !== st.state)
                                    );
                                } else {
                                    QueryHelper.updateFilteredStatuses(query, [...filteredStatuses, st.state]);
                                }
                            }}
                            colorDot={st.color ? "#" + st.color : undefined}
                        />
                    ))}
                </div>
            }
        >
            <>
                {!!errorMessage && (
                    <Message size="tiny" error>
                        {errorMessage}
                    </Message>
                )}
                {!!treeError && (
                    <Message size="tiny" error>
                        {treeError}
                    </Message>
                )}
                {isHierarchical ? (
                    <WorkItemsTree
                        query={query}
                        rows={treeRows}
                        isPermawatch={isPermawatch}
                        onUpdate={updateWorkItems}
                        isMobile={isMobile}
                        size={getTableSize()}
                        expanded={expandedIds}
                        loading={loadingNodes}
                        onToggle={toggleTreeNode}
                    />
                ) : (
                    !!flatElements.length &&
                    (isMobile ? (
                        <CardGroup stacked>{flatElements}</CardGroup>
                    ) : (
                        <Table className="wiTable" compact size={getTableSize()}>
                            <tbody>{flatElements}</tbody>
                        </Table>
                    ))
                )}
            </>
        </CollapsibleBlock>
    );
}
