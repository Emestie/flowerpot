import { useContextMenu } from "../../ui/context-menu";
import { WorkItem } from "../../models/work-item";
import { useDataStore } from "../../zustand/data";
import { useSettingsStore } from "../../zustand/settings";

/**
 * The chrome shared by every way of showing a work item (a row, a card, a hierarchical row):
 * its right-click menu and the click that clears its unread mark.
 */
export function useWorkItemRow(item: WorkItem) {
    const showUnreads = useSettingsStore((state) => state.showUnreads);
    const changesCollection = useDataStore((state) => state.changesCollection);
    const setChangesCollectionItem = useDataStore((state) => state.setChangesCollectionItem);

    const menu = useContextMenu();

    const dropChanges = () => {
        if (showUnreads && changesCollection[item.id]) {
            setChangesCollectionItem(item, false);
        }
    };

    return { menu, dropChanges };
}
