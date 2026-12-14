import { useEffect, useSyncExternalStore } from "react";
import WorkItemChildren from "../../helpers/WorkItemChildren";
import { Icon } from "../../ui/icon";
import { WorkItem } from "../../models/work-item";
import { s } from "../../values/Strings";

interface IProps {
    workItem: WorkItem;
    accountId: string;
}

/** A parent can have a hundred children; the tooltip stays readable. */
const MAX_TOOLTIP_LINES = 5;

/** Native tooltips do not wrap, and the titles here are long sentences. */
const TITLE_LIMIT = 70;

function shrink(title: string): string {
    if (!title) return "";
    return title.length > TITLE_LIMIT ? title.slice(0, TITLE_LIMIT - 1) + "…" : title;
}

/**
 * Shows how many children of the work item are closed, e.g. "2/5", and hides itself for an item
 * without children. A child counts as closed when its state category is Resolved or Completed;
 * children in the Removed category are not counted at all.
 *
 * The ids come from the relations of the response (`WorkItem.childIds`); the states are resolved
 * through the shared cache, which batches the children of all visible rows into one request.
 */
export function WorkItemChildrenCounter(props: IProps) {
    const { workItem, accountId } = props;
    const ids = workItem.childIds || [];
    const idsKey = ids.join(",");

    //the cache is not reactive by itself, so the rows subscribe to its changes
    useSyncExternalStore(WorkItemChildren.subscribe, () =>
        WorkItemChildren.snapshot(accountId, workItem._collectionName, ids)
    );

    //`workItem` is a new instance after every refresh, so the states are re-checked once per
    //refresh round; `ensure` skips what is still fresh
    useEffect(() => {
        if (idsKey) WorkItemChildren.ensure(accountId, workItem._collectionName, ids);
    }, [accountId, workItem, idsKey]);

    if (!ids.length) return null;

    const summary = WorkItemChildren.summary(accountId, workItem._collectionName, ids);

    //nothing is shown until every child is known, and an item whose children are all removed
    //has no counter at all
    if (!summary || summary.total === 0) return null;

    const done = summary.resolved === summary.total;

    const lines = WorkItemChildren.describe(accountId, workItem._collectionName, ids).map((child) => {
        const meta = [child.type, child.state].filter((x) => !!x).join(" ");
        const title = shrink(child.title);
        return (`#${child.id} ${meta}` + (title ? ": " + title : "")).trimEnd();
    });

    const visibleLines = lines.slice(0, MAX_TOOLTIP_LINES);
    const hiddenCount = lines.length - visibleLines.length;

    const title = [s("wiChildrenHint")]
        .concat(visibleLines)
        .concat(hiddenCount > 0 ? [s("wiChildrenMore").replace("{count}", String(hiddenCount))] : [])
        .join("\n");

    //no click: the work item form of this server ignores tab parameters, and opening the item
    //would not show its links anyway, so a click goes through to the row and clears its unread mark
    return (
        <span className={done ? "wi-children wi-children-green" : "wi-children"} title={title}>
            <Icon name="list ul" />
            {summary.resolved}/{summary.total}
        </span>
    );
}
