import { Icon } from "../../ui/icon";
import { WorkItem } from "../../models/work-item";
import { s } from "../../values/Strings";

interface IProps {
    workItem: WorkItem;
}

/** A work item can carry a dozen branches; the tooltip stays readable. */
const MAX_TOOLTIP_LINES = 5;

/**
 * Marks a work item with a branch icon when a git branch is attached to it.
 *
 * The branches come from the relations of the response (`WorkItem.branchRefs`), so nothing is
 * fetched. The icon always keeps the text colour: it only says "a branch is attached", the hint
 * lists which ones. There is no click: unlike a pull request, a branch has no page of its own.
 */
export function WorkItemBranchIndicator(props: IProps) {
    const { workItem } = props;
    const refs = workItem.branchRefs || [];

    if (!refs.length) return null;

    const names = refs.map((ref) => ref.name);
    const visibleNames = names.slice(0, MAX_TOOLTIP_LINES);
    const hiddenCount = names.length - visibleNames.length;

    const title = [s("wiBranchHint")]
        .concat(visibleNames)
        .concat(hiddenCount > 0 ? [s("wiBranchMore").replace("{count}", String(hiddenCount))] : [])
        .join("\n");

    //no click handler on purpose: a click goes through to the row and clears its unread mark
    return (
        <span className="wi-branch" title={title}>
            <Icon name="code branch" />
        </span>
    );
}
