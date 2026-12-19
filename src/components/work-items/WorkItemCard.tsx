import { Card } from "../../ui/card";
import { Query } from "../../models/query";
import { WorkItem } from "../../models/work-item";
import { WorkItemCardContent } from "./work-item-card-content";
import { workItemRowClass } from "./work-item-cells";
import { useWorkItemRow } from "./use-work-item-row";

interface IProps {
    item: WorkItem;
    query: Query;
    isPermawatch: boolean;
    onUpdate: (wi: WorkItem) => void;
}

/** A work item of a flat query on a narrow screen: one card, no nesting. */
export function WorkItemCard(props: IProps) {
    const { menu, dropChanges } = useWorkItemRow(props.item);

    const cardClassName = ["wi-card", workItemRowClass(props.query, props.item), props.item.isRed ? "negative" : ""]
        .filter(Boolean)
        .join(" ");

    return (
        <Card className={cardClassName} onClick={dropChanges} onContextMenu={menu.open} wide>
            <WorkItemCardContent item={props.item} query={props.query} onUpdate={props.onUpdate} menu={menu} />
        </Card>
    );
}
