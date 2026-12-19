import { Table } from "../../ui/table";
import { Query } from "../../models/query";
import { WorkItem } from "../../models/work-item";
import { WorkItemCells, workItemRowClass } from "./work-item-cells";
import { WorkItemTreeToggle } from "./work-item-tree-toggle";
import { useWorkItemRow } from "./use-work-item-row";

/** One level of the tree is this wide. */
export const TREE_INDENT_PX = 16;

interface IProps {
    item: WorkItem;
    query: Query;
    isPermawatch: boolean;
    onUpdate: (wi: WorkItem) => void;
    /** 0 for the top level of the block. */
    depth: number;
    isCollapsed: boolean;
    /** The children are being fetched. */
    isLoading: boolean;
    /** Absent for an item without children. */
    onToggleCollapse?: () => void;
}

/**
 * A work item of a hierarchical query: the same cells as a flat row, with the indent of its
 * level and the open/close control in front of the id.
 *
 * The indent sits inside the id cell: a table column is as wide for every row, so a cell of
 * its own would move the column, not the row.
 */
export function TreeWorkItemRow(props: IProps) {
    const { menu, dropChanges } = useWorkItemRow(props.item);

    const leading = (
        <span className="wi-tree-indent" style={{ paddingLeft: props.depth * TREE_INDENT_PX }}>
            <WorkItemTreeToggle
                isCollapsed={props.isCollapsed}
                isLoading={props.isLoading}
                onToggle={props.onToggleCollapse}
            />
        </span>
    );

    return (
        <Table.Row
            negative={props.item.isRed}
            onClick={dropChanges}
            className={workItemRowClass(props.query, props.item)}
            onContextMenu={menu.open}
        >
            <WorkItemCells
                item={props.item}
                query={props.query}
                onUpdate={props.onUpdate}
                menu={menu}
                leading={leading}
                //the tree shows the children of the item itself, a second count of them is noise
                showChildrenCounter={false}
            />
        </Table.Row>
    );
}
