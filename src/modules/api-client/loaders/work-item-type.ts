import { Loader } from "../loader";
import { IResponseWorkItem } from "../types";
import { IWorkItemType } from "../types/work-item-type";

export function createWorkItemTypeLoaders(loader: Loader) {
    const cache: Record<string, Promise<IWorkItemType>> = {};

    return {
        async getTypeInfo(wir: IResponseWorkItem): Promise<IWorkItemType | undefined> {
            const key = wir._links?.workItemType?.href;

            if (!key) return undefined;

            if (!cache[key]) {
                cache[key] = loader<IWorkItemType>(key);
            }

            return cache[key];
        },
        /**
         * Reads a work item type by its own href, e.g. one built from the url of a child work item.
         * The states carry the category (Proposed/InProgress/Resolved/Completed/Removed) that the
         * children counter needs, because the category knows which states are closed and which are
         * "Removed" even when a project renamed them.
         */
        async getByHref(href: string): Promise<IWorkItemType | undefined> {
            if (!href) return undefined;

            const key = withApiVersion(href);

            if (!cache[key]) {
                cache[key] = loader<IWorkItemType>(key);
            }

            return cache[key];
        },
    };
}

/** `_links` hrefs of Azure DevOps usually carry no api-version, the server then answers a 404. */
function withApiVersion(href: string): string {
    if (/[?&]api-version=/i.test(href)) return href;
    return href + (href.includes("?") ? "&" : "?") + "api-version=5.1";
}
