import { CardGroup } from "../../ui/card";
import { Table, type TableSize } from "../../ui/table";
import type { ITreeRow } from "../../helpers/work-item-tree";
import { Query } from "../../models/query";
import { WorkItem } from "../../models/work-item";
import { TreeWorkItemCard } from "./tree-work-item-card";
import { TreeWorkItemRow } from "./tree-work-item-row";

interface IProps {
    query: Query;
    /** The rows of the block in query order, each with the depth of its indent. */
    rows: ITreeRow<WorkItem>[];
    isPermawatch: boolean;
    onUpdate: (wi: WorkItem) => void;
    isMobile: boolean;
    size?: TableSize;
    /** The levels that are open; a closed one has no rows of its own. */
    expanded: ReadonlySet<number>;
    /** The levels whose children are being fetched right now. */
    loading: ReadonlySet<number>;
    onToggle: (id: number) => void;
}

/**
 * The table of a hierarchical query: the same columns as the flat one, each row indented by
 * its depth, and the children of a row are loaded when it is opened.
 *
 * It is a component of its own on purpose: the flat table knows nothing about nesting, and
 * this one owns the only thing that is different, the open state of every node.
 */
export function WorkItemsTree(props: IProps) {
    if (!props.rows.length) return null;

    const elements = props.rows.map(({ item, depth }) =>
        props.isMobile ? (
            <TreeWorkItemCard
                key={item.id}
                query={props.query}
                item={item}
                isPermawatch={props.isPermawatch}
                onUpdate={props.onUpdate}
                depth={depth}
                isCollapsed={!props.expanded.has(item.id)}
                isLoading={props.loading.has(item.id)}
                onToggleCollapse={item.hasChildren ? () => props.onToggle(item.id) : undefined}
            />
        ) : (
            <TreeWorkItemRow
                key={item.id}
                query={props.query}
                item={item}
                isPermawatch={props.isPermawatch}
                onUpdate={props.onUpdate}
                depth={depth}
                isCollapsed={!props.expanded.has(item.id)}
                isLoading={props.loading.has(item.id)}
                onToggleCollapse={item.hasChildren ? () => props.onToggle(item.id) : undefined}
            />
        )
    );

    if (props.isMobile) return <CardGroup stacked>{elements}</CardGroup>;

    return (
        <Table className="wiTable wiTreeTable" compact size={props.size}>
            <tbody>{elements}</tbody>
        </Table>
    );
}
