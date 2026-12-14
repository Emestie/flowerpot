/** A link of the work item, returned when the response is expanded with relations. */
export interface IWorkItemRelation {
    rel: string;
    url: string;
    attributes?: {
        name?: string;
        [key: string]: unknown;
    };
}

/**
 * A pull request attached to a work item.
 *
 * Azure DevOps links the PR as an artifact: `vstfs:///Git/PullRequestId/{project}%2F{repo}%2F{pr}`,
 * where the project and the repository are guids, so the PR can be resolved from any collection.
 */
export interface IPullRequestRef {
    projectId: string;
    repoId: string;
    prId: number;
}

/**
 * A git branch attached to a work item.
 *
 * Azure DevOps links the branch as an artifact: `vstfs:///Git/Ref/{project}%2F{repo}%2FGB{branch}`,
 * where the project and the repository are guids and `GB` marks a branch (a tag carries `GT`).
 * The branch name itself may contain slashes, which is why only the two separators are escaped.
 */
export interface IBranchRef {
    projectId: string;
    repoId: string;
    name: string;
}

export interface IResponseWorkItem {
    id: number;
    rev: number;
    url: string;
    relations?: IWorkItemRelation[];
    fields: {
        "System.WorkItemType": string;
        "System.AssignedTo": any;
        "System.CreatedDate": string;
        "System.CreatedBy": any;
        "System.Title": string;
        "System.TeamProject": string;
        "EOS.QA.PromptnessLevel"?: string;
        "EOS.QA.ImportanceLevel"?: string;
        "Microsoft.VSTS.Common.Rank"?: string;
        "System.IterationPath": string;
        "System.AreaPath": string;
        "Microsoft.VSTS.Common.Priority"?: string; //promptness
        "Microsoft.VSTS.Common.Severity"?: string; //importance
        "System.State": string;
        "System.History": string;
        "System.Tags": string;
        "Custom.RequestNumber"?: string;
        "Custom.f21f0e34-49b2-4aac-b6a3-56ced21e1fcd"?: string;
    };
    _links: {
        workItemType: { href: string };
        html: { href: string };
    };
}

export interface IWorkItemShort {
    id: number;
    collection: string;
    /** Position in a hierarchical query; `undefined` for the items of a flat one. */
    depth?: number;
    parentId?: number | null;
    hasChildren?: boolean;
}

/**
 * A child work item, read only far enough to count the children of another item:
 * the state, the type (the state category is resolved from it) and the title for the hint.
 */
export interface IWorkItemChild {
    id: number;
    state: string;
    type: string;
    title: string;
    /** The project of the child, needed to read the states of its type. */
    project: string;
}

/** A `workitemsbatch` item restricted to the fields requested for the children counter. */
export interface IResponseWorkItemChild {
    id: number;
    fields?: {
        "System.State"?: string;
        "System.WorkItemType"?: string;
        "System.Title"?: string;
        "System.TeamProject"?: string;
    };
}

/** The link type Azure DevOps uses for the direct children of a work item. */
export const CHILD_LINK_TYPE = "System.LinkTypes.Hierarchy-Forward";

/** The link type Azure DevOps uses for the parent of a work item. */
export const PARENT_LINK_TYPE = "System.LinkTypes.Hierarchy-Reverse";

/**
 * The only fields the children counter needs; keeps one child at roughly 300 bytes.
 * `System.TeamProject` is the project segment of the work item type url, which the response
 * `url` of a field-restricted batch does not carry.
 */
export const CHILD_FIELDS = ["System.State", "System.WorkItemType", "System.Title", "System.TeamProject"];
