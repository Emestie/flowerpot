import { Table } from "../../ui/table";
import { Query } from "../../models/query";
import { WorkItem } from "../../models/work-item";
import { WorkItemCells, workItemRowClass } from "./work-item-cells";
import { useWorkItemRow } from "./use-work-item-row";

interface IProps {
    item: WorkItem;
    query: Query;
    isPermawatch: boolean;
    onUpdate: (wi: WorkItem) => void;
}

/** A work item of a flat query: one table row, no nesting. */
export function WorkItemRow(props: IProps) {
    const { menu, dropChanges } = useWorkItemRow(props.item);

    return (
        <Table.Row
            negative={props.item.isRed}
            onClick={dropChanges}
            className={workItemRowClass(props.query, props.item)}
            onContextMenu={menu.open}
        >
            <WorkItemCells item={props.item} query={props.query} onUpdate={props.onUpdate} menu={menu} />
        </Table.Row>
    );
}
