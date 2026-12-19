import { Icon } from "../../ui/icon";
import { s } from "../../values/Strings";

interface IProps {
    isCollapsed: boolean;
    /** The children are being fetched: the control says so and takes no clicks. */
    isLoading?: boolean;
    /** Absent for a leaf: the slot stays, empty, so the items of one depth line up. */
    onToggle?: () => void;
}

/**
 * The open/close control of a hierarchical row or card.
 *
 * A leaf keeps an empty slot of the same width; without it the ids of one depth would not
 * line up. A click on the control must not reach the row: it opens a level, it does not
 * open or "read" the item.
 */
export function WorkItemTreeToggle({ isCollapsed, isLoading, onToggle }: IProps) {
    if (isLoading) {
        return (
            <span className="wi-tree-toggle wi-tree-toggle-loading" title={s("loading")}>
                <Icon name="circle notched" loading />
            </span>
        );
    }

    return (
        <span
            className={"wi-tree-toggle" + (onToggle ? "" : " wi-tree-toggle-empty")}
            title={onToggle ? s(isCollapsed ? "wiTreeExpandHint" : "wiTreeCollapseHint") : undefined}
            onClick={
                onToggle
                    ? (e) => {
                          e.stopPropagation();
                          onToggle();
                      }
                    : undefined
            }
        >
            {onToggle && <Icon size="small" name={isCollapsed ? "angle right" : "angle down"} />}
        </span>
    );
}
