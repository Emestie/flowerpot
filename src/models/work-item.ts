import {
    CHILD_LINK_TYPE,
    IBranchRef,
    IPullRequestRef,
    IResponseWorkItem,
    IWorkItemRelation,
} from "../modules/api-client/types";
import { IWorkItemType } from "../modules/api-client/types/work-item-type";
import { Query } from "./query";
import { ItemsCommon } from "../helpers/ItemsCommon";
import Lists from "../helpers/Lists";
import { TLists } from "../helpers/Settings";
import { useSettingsStore } from "../zustand/settings";
import { s } from "../values/Strings";

//! do not use functions in WorkItem
export class WorkItem {
    id: number;
    rev: number;
    type: string;
    typeIconUrl: string | undefined;
    iterationPath: string;
    areaPath: string;
    assignedTo: string;
    assignedToFull: string;
    assignedToImg: string;
    createdDate: string;
    freshness: string;
    createdBy: string;
    createdByFull: string;
    createdByImg: string;
    title: string;
    titleFull: string;
    url: string;
    state: string;
    stateColor: string | undefined;
    states: IWorkItemType["states"] | undefined;
    tags: string;
    _isMine: boolean;
    _list?: TLists;
    _queryId: string;
    _collectionName: string;
    createdByTextName: string;
    assignedToTextName: string;
    priority: number | undefined;
    priorityText: string;
    isRed: boolean;
    requestNumber: string | undefined;
    /** Pull requests attached to the item, read from the relations of the response. */
    prRefs: IPullRequestRef[];
    /** Git branches attached to the item, read from the relations of the response. */
    branchRefs: IBranchRef[];
    /** Ids of the direct children of the item, read from the relations of the response. */
    childIds: number[];
    /** Position in a hierarchical query: 0, `null` and `false` for a flat one. */
    depth: number;
    parentId: number | null;
    hasChildren: boolean;

    constructor(resp: IResponseWorkItem, query: Query, workItemType: IWorkItemType | undefined) {
        const fields = resp.fields ?? ({} as IResponseWorkItem["fields"]);

        const isMine =
            fields["System.AssignedTo"]?.descriptor ===
            useSettingsStore.getState().accounts.find((x) => x.id === query.accountId)?.descriptor;

        const type = fields["System.WorkItemType"] || "";
        const createdByFull = ItemsCommon.parseNameField(fields["System.CreatedBy"] || "");
        const assignedToFull = ItemsCommon.parseNameField(fields["System.AssignedTo"] || "");
        const _list = getListName(query.accountId, resp.id, query.collectionName);

        const { priority, priorityText } = calculatePriority(resp);

        this.id = resp.id;
        this.rev = resp.rev;
        this.url = resp._links?.html?.href ?? "";
        this.type = type;
        this.typeIconUrl = workItemType?.icon.url;
        this.assignedTo = ItemsCommon.shortName(ItemsCommon.parseNameField(fields["System.AssignedTo"]) || "");
        this.assignedToFull = assignedToFull;
        this.assignedToImg = fields["System.AssignedTo"]?.imageUrl || "";
        this.createdDate = fields["System.CreatedDate"];
        this.freshness = ItemsCommon.getTerm(fields["System.CreatedDate"]);
        this.createdBy = ItemsCommon.shortName(ItemsCommon.parseNameField(fields["System.CreatedBy"] || "")) || "";
        this.createdByFull = createdByFull;
        this.createdByImg = fields["System.CreatedBy"]?.imageUrl || "";
        this.title = ItemsCommon.shortTitle(fields["System.Title"]) || "";
        this.titleFull = fields["System.Title"] || "";
        this.iterationPath = fields["System.IterationPath"] || "";
        this.areaPath = fields["System.AreaPath"] || "";
        this.state = fields["System.State"] || "";
        this.stateColor = workItemType?.states.find((state) => state.name === fields["System.State"])?.color;
        this.states = workItemType?.states;
        this.tags = fields["System.Tags"] || "";
        this._isMine = isMine;
        this._list = _list;
        this._queryId = query.queryId;
        this._collectionName = query.collectionName;
        this.createdByTextName = createdByFull.split(" <")[0];
        this.assignedToTextName = assignedToFull.split(" <")[0];
        this.priority = priority;
        this.priorityText = priorityText;
        this.isRed = priority === 1;
        this.requestNumber =
            fields["Custom.RequestNumber"] || fields["Custom.f21f0e34-49b2-4aac-b6a3-56ced21e1fcd"] || undefined;
        this.prRefs = parsePullRequestRefs(resp.relations);
        this.branchRefs = parseBranchRefs(resp.relations);
        this.childIds = parseChildIds(resp.relations);
        //a hierarchical query fills these from its links, see work-item loader
        this.depth = 0;
        this.parentId = null;
        this.hasChildren = false;

        if (query.queryId.startsWith("___permawatch")) {
            const itemFromList = useSettingsStore
                .getState()
                .lists.permawatch.find((x) => x.id === this.id && x.accountId === query.accountId);
            this._collectionName = itemFromList?.collection || "";
        }
    }
}

function rankToNumber(rank?: string) {
    if (!rank) return undefined;
    return +rank || undefined;
}

function extractLevel(level?: string): number | undefined {
    if (!level) return undefined;
    if (+level) return +level;
    return +level[0];
}

function calculatePriority(resp: IResponseWorkItem): { priority: number | undefined; priorityText: string } {
    const fields = resp.fields ?? ({} as IResponseWorkItem["fields"]);

    const promptness = fields["EOS.QA.PromptnessLevel"] || fields["Microsoft.VSTS.Common.Priority"];
    const importance = fields["EOS.QA.ImportanceLevel"] || fields["Microsoft.VSTS.Common.Severity"];
    const rank = fields["Microsoft.VSTS.Common.Rank"];

    const priorityText = [
        promptness ? s("priority") + " " + promptness : undefined,
        importance ? s("severity") + " " + importance : undefined,
        rank ? "Rank " + rank : undefined,
    ]
        .filter((x) => !!x)
        .join(", ");

    const priority =
        extractLevel(fields["EOS.QA.PromptnessLevel"]) ??
        extractLevel(fields["Microsoft.VSTS.Common.Priority"]) ??
        extractLevel(fields["EOS.QA.ImportanceLevel"]) ??
        extractLevel(fields["Microsoft.VSTS.Common.Severity"]) ??
        rankToNumber(fields["Microsoft.VSTS.Common.Rank"]);

    return { priorityText, priority };
}

function getListName(accountId: string, id: number, collectionName: string): TLists | undefined {
    return Lists.getListOf(accountId, collectionName, id);
}

const PULL_REQUEST_LINK_PREFIX = "vstfs:///Git/PullRequestId/";

/**
 * Reads the pull requests attached to the work item out of its relations.
 * Returns `[]` when the response was not expanded with relations.
 *
 * The url is `vstfs:///Git/PullRequestId/{project}%2F{repo}%2F{prId}`; the server is
 * inconsistent about the case of the escape (`%2F` and `%2f` both occur), so it is decoded
 * before splitting. Commit, build and branch artifacts share the `vstfs:///` shape and are skipped.
 */
export function parsePullRequestRefs(relations: IWorkItemRelation[] | undefined): IPullRequestRef[] {
    if (!relations?.length) return [];

    const refs: IPullRequestRef[] = [];
    const seen = new Set<string>();

    for (const relation of relations) {
        const url = relation?.url;
        if (
            !url ||
            url.slice(0, PULL_REQUEST_LINK_PREFIX.length).toLowerCase() !== PULL_REQUEST_LINK_PREFIX.toLowerCase()
        ) {
            continue;
        }

        const parts = url.slice(PULL_REQUEST_LINK_PREFIX.length).replace(/%2f/gi, "/").split("/");
        if (parts.length < 3) continue;

        const prId = Number(parts[2]);
        if (!Number.isInteger(prId) || prId <= 0) continue;

        const key = `${parts[0].toLowerCase()}|${parts[1].toLowerCase()}|${prId}`;
        if (seen.has(key)) continue;
        seen.add(key);

        refs.push({ projectId: parts[0], repoId: parts[1], prId });
    }

    return refs;
}

const BRANCH_LINK_PREFIX = "vstfs:///Git/Ref/";

/**
 * Reads the git branches attached to the work item out of its relations.
 * Returns `[]` when the response was not expanded with relations.
 *
 * The url is `vstfs:///Git/Ref/{project}%2F{repo}%2FGB{branch}`; only the two separators are
 * escaped, so the branch name keeps its own slashes (`GBm/vuln26`). Tags (`GT...`), commits and
 * pull requests share the `vstfs:///Git/` shape and are skipped.
 */
export function parseBranchRefs(relations: IWorkItemRelation[] | undefined): IBranchRef[] {
    if (!relations?.length) return [];

    const refs: IBranchRef[] = [];
    const seen = new Set<string>();

    for (const relation of relations) {
        const url = relation?.url;
        if (!url || url.slice(0, BRANCH_LINK_PREFIX.length).toLowerCase() !== BRANCH_LINK_PREFIX.toLowerCase()) {
            continue;
        }

        const parts = url.slice(BRANCH_LINK_PREFIX.length).split(/%2f/i);
        if (parts.length < 3) continue;

        //everything after the second separator is the artifact id, the branch name included
        const artifact = decodeArtifact(parts.slice(2).join("/"));
        if (artifact.slice(0, 2).toUpperCase() !== "GB") continue;

        const name = artifact.slice(2);
        if (!name) continue;

        const key = `${parts[0].toLowerCase()}|${parts[1].toLowerCase()}|${name.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);

        refs.push({ projectId: parts[0], repoId: parts[1], name });
    }

    return refs;
}

/** A branch name may be percent-encoded (spaces, non-latin letters); an invalid escape must not throw. */
function decodeArtifact(artifact: string): string {
    try {
        return decodeURIComponent(artifact);
    } catch {
        return artifact;
    }
}

/**
 * Reads the ids of the direct children out of the relations of the item.
 * Returns `[]` when the response was not expanded with relations.
 *
 * Only `System.LinkTypes.Hierarchy-Forward` links are children; the parent link, "Related"
 * links and duplicates are skipped. The id is the last segment of the work item url.
 */
export function parseChildIds(relations: IWorkItemRelation[] | undefined): number[] {
    if (!relations?.length) return [];

    const ids: number[] = [];
    const seen = new Set<number>();

    for (const relation of relations) {
        if (relation?.rel !== CHILD_LINK_TYPE) continue;

        const match = /\/workItems\/(\d+)\/?$/i.exec(relation.url || "");
        if (!match) continue;

        const id = Number(match[1]);
        if (!Number.isInteger(id) || id <= 0 || seen.has(id)) continue;

        seen.add(id);
        ids.push(id);
    }

    return ids;
}
