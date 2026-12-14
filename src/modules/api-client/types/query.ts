import { Errorful } from "./common";

export interface IResponseQuery {
    children?: IResponseQuery[];
    id: string;
    isFolder: boolean;
    isPublic: boolean;
    name: string;
    path: string;
}

interface IQueryResultWorkItem {
    id: number;
    url: string;
}

/**
 * A link of a hierarchical ("tree") query result. The query answers with links, not with
 * items: the roots are the entries whose `source` is null.
 */
export interface IQueryResultRelation {
    rel?: string | null;
    source?: IQueryResultWorkItem | null;
    target: IQueryResultWorkItem;
}

export interface IQueryResult extends Errorful {
    /** `flat`, `tree` or `oneHop`. */
    queryType: string;
    /** `workItems` for a flat query, `workItemLink` for a hierarchical one. */
    queryResultType: string;
    workItems: IQueryResultWorkItem[];
    workItemRelations: IQueryResultRelation[];
}
