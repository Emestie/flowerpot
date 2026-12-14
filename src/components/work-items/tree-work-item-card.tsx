import { Card } from "../../ui/card";
import { Query } from "../../models/query";
import { WorkItem } from "../../models/work-item";
import { WorkItemCardContent } from "./work-item-card-content";
import { workItemRowClass } from "./work-item-cells";
import { WorkItemTreeToggle } from "./work-item-tree-toggle";
import { useWorkItemRow } from "./use-work-item-row";

/** A level of the tree is narrower on a card than in the table. */
export const TREE_CARD_INDENT_PX = 12;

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
 * A work item of a hierarchical query on a narrow screen. There are no table cells to
 * indent, so the card itself moves right by one step per level and the open/close control
 * joins the header.
 */
export function TreeWorkItemCard(props: IProps) {
    const { menu, dropChanges } = useWorkItemRow(props.item);

    const cardClassName = ["wi-card", workItemRowClass(props.query, props.item), props.item.isRed ? "negative" : ""]
        .filter(Boolean)
        .join(" ");

    return (
        <Card
            className={cardClassName}
            style={{ marginLeft: props.depth * TREE_CARD_INDENT_PX }}
            onClick={dropChanges}
            onContextMenu={menu.open}
            wide
        >
            <WorkItemCardContent
                item={props.item}
                query={props.query}
                onUpdate={props.onUpdate}
                menu={menu}
                leading={
                    <WorkItemTreeToggle
                        isCollapsed={props.isCollapsed}
                        isLoading={props.isLoading}
                        onToggle={props.onToggleCollapse}
                    />
                }
                //the tree shows the children of the item itself, a second count of them is noise
                showChildrenCounter={false}
            />
        </Card>
    );
}
