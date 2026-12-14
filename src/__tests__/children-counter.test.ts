import { afterEach, describe, expect, it, vi } from "vitest";
import WorkItemChildren, { summarizeChildren } from "../helpers/WorkItemChildren";
import { parseChildIds, WorkItem } from "../models/work-item";
import { useSettingsStore } from "../zustand/settings";
import { makeAccount, makeJsonResponse, makeQuery, resetStores, stubFetch, ON_PREM_URL } from "./test-utils";

const COLLECTION = "Collection2020";
const PROJECT = "b51b8305-d1a4-4217-8352-bc63b41b0096";
const BATCH_URL = `${ON_PREM_URL}${COLLECTION}/_apis/wit/workitemsbatch?api-version=5.1`;

function childLink(id: number) {
    return {
        rel: "System.LinkTypes.Hierarchy-Forward",
        url: `${ON_PREM_URL}${COLLECTION}/${PROJECT}/_apis/wit/workItems/${id}`,
        attributes: { name: "Child" },
    };
}

function parentLink(id: number) {
    return {
        rel: "System.LinkTypes.Hierarchy-Reverse",
        url: `${ON_PREM_URL}${COLLECTION}/${PROJECT}/_apis/wit/workItems/${id}`,
        attributes: { name: "Parent" },
    };
}

afterEach(() => {
    WorkItemChildren.reset();
    resetStores();
    vi.unstubAllGlobals();
});

describe("parseChildIds", () => {
    it("reads the children of an expanded work item and ignores the parent link", () => {
        const ids = parseChildIds([
            childLink(1522),
            parentLink(1390),
            childLink(41053),
            { rel: "System.LinkTypes.Related", url: `${ON_PREM_URL}${COLLECTION}/${PROJECT}/_apis/wit/workItems/77` },
            { rel: "ArtifactLink", url: "vstfs:///Git/PullRequestId/x%2Fy%2F1" },
        ]);

        expect(ids).toEqual([1522, 41053]);
    });

    it("drops duplicates and accepts a trailing slash", () => {
        expect(parseChildIds([childLink(5), childLink(5), { ...childLink(6), url: childLink(6).url + "/" }])).toEqual([
            5, 6,
        ]);
    });

    it("returns nothing for a response that was not expanded with relations", () => {
        expect(parseChildIds(undefined)).toEqual([]);
        expect(parseChildIds([])).toEqual([]);
    });
});

describe("summarizeChildren", () => {
    const child = (state: string, category: any = "unknown") => ({ state, category });

    it("counts resolved and completed children as closed", () => {
        const summary = summarizeChildren([
            child("Closed", "Completed"),
            child("Resolved", "Resolved"),
            child("Ready for Review", "InProgress"),
            child("New", "Proposed"),
        ]);

        expect(summary).toEqual({ resolved: 2, total: 4 });
    });

    it("does not count children in the removed category at all", () => {
        const summary = summarizeChildren([child("Closed", "Completed"), child("Removed", "Removed")]);

        expect(summary).toEqual({ resolved: 1, total: 1 });
    });

    it("falls back to the standard state names when the category is unknown", () => {
        const summary = summarizeChildren([child("Closed"), child("Removed"), child("Active")]);

        expect(summary).toEqual({ resolved: 1, total: 2 });
    });

    it("counts a renamed state by its category, not by its name", () => {
        //a project on this server calls the removed state "False Positive"
        const summary = summarizeChildren([child("False Positive", "Removed"), child("Closed", "Completed")]);

        expect(summary).toEqual({ resolved: 1, total: 1 });
    });

    it("reports nothing for an item without children", () => {
        expect(summarizeChildren([])).toEqual({ resolved: 0, total: 0 });
    });
});

describe("WorkItemChildren cache", () => {
    it("hides the counter until the state of every child is known", () => {
        WorkItemChildren.seed("acc1", COLLECTION, [{ id: 1, state: "Closed", category: "Completed" }]);

        expect(WorkItemChildren.summary("acc1", COLLECTION, [1, 2])).toBeUndefined();
        expect(WorkItemChildren.summary("acc1", COLLECTION, [1])).toEqual({ resolved: 1, total: 1 });
    });

    it("lists the open children first and skips the removed ones", () => {
        WorkItemChildren.seed("acc1", COLLECTION, [
            { id: 3, state: "Closed", category: "Completed", title: "Third", type: "Task" },
            { id: 1, state: "Removed", category: "Removed", title: "Gone", type: "Task" },
            { id: 2, state: "Active", category: "InProgress", title: "Second", type: "Task" },
        ]);

        expect(WorkItemChildren.describe("acc1", COLLECTION, [3, 1, 2]).map((child) => child.id)).toEqual([2, 3]);
        expect(WorkItemChildren.summary("acc1", COLLECTION, [3, 1, 2])).toEqual({ resolved: 1, total: 2 });
    });

    it("changes the snapshot when a child closes", () => {
        WorkItemChildren.seed("acc1", COLLECTION, [{ id: 1, state: "Active", category: "InProgress" }]);
        const before = WorkItemChildren.snapshot("acc1", COLLECTION, [1]);

        WorkItemChildren.seed("acc1", COLLECTION, [{ id: 1, state: "Closed", category: "Completed" }]);

        expect(WorkItemChildren.snapshot("acc1", COLLECTION, [1])).not.toBe(before);
        expect(WorkItemChildren.snapshot("acc1", COLLECTION, [2])).toBe("-");
    });

    it("batches the children of several rows into one request and reads each type once", async () => {
        useSettingsStore.getState().setAccounts([makeAccount(ON_PREM_URL, "acc1")]);

        const types = {
            Task: [
                { name: "Active", color: "blue", category: "InProgress" },
                { name: "Resolved", color: "yellow", category: "Resolved" },
                { name: "Closed", color: "green", category: "Completed" },
                { name: "Removed", color: "red", category: "Removed" },
            ],
            Bug: [{ name: "Closed", color: "green", category: "Completed" }],
        } as Record<string, { name: string; color: string; category: string }[]>;

        const calls = stubFetch((url, init) => {
            if (url === BATCH_URL) {
                const { ids } = JSON.parse(String(init?.body));

                return makeJsonResponse({
                    //id 4 never comes back: it was deleted
                    value: ids
                        .filter((id: number) => id !== 4)
                        .map((id: number) => ({
                            id,
                            fields: {
                                //1 and 2 are tasks, 3 is a closed bug
                                "System.WorkItemType": id === 3 ? "Bug" : "Task",
                                "System.State": id === 1 ? "Active" : id === 2 ? "Resolved" : "Closed",
                                "System.Title": "Child " + id,
                                "System.TeamProject": "EOSPlatform",
                            },
                        })),
                });
            }

            const type = Object.keys(types).find((name) => url.includes("/workItemTypes/" + name));
            if (type) {
                return makeJsonResponse({
                    name: type,
                    referenceName: type,
                    description: "",
                    color: "",
                    icon: { id: "", url: "" },
                    isDisabled: false,
                    url,
                    states: types[type],
                });
            }

            return makeJsonResponse({}, { status: 500 });
        });

        WorkItemChildren.ensure("acc1", COLLECTION, [1, 2]);
        WorkItemChildren.ensure("acc1", COLLECTION, [3, 4]);
        await WorkItemChildren.flushNow();

        const batches = calls.filter((call) => call.url === BATCH_URL);
        expect(batches).toHaveLength(1);
        expect(JSON.parse(String(batches[0].init?.body))).toEqual({
            ids: [1, 2, 3, 4],
            fields: ["System.State", "System.WorkItemType", "System.Title", "System.TeamProject"],
        });

        expect(WorkItemChildren.summary("acc1", COLLECTION, [1, 2, 3])).toEqual({ resolved: 2, total: 3 });
        //the deleted child is gone, not pending, so it does not hold the counter
        expect(WorkItemChildren.summary("acc1", COLLECTION, [1, 2, 3, 4])).toEqual({ resolved: 2, total: 3 });

        //one request per work item type, whatever the number of children, addressed by the project
        //the child itself reports
        expect(calls.filter((call) => call.url.includes("/workItemTypes/")).map((call) => call.url)).toEqual([
            `${ON_PREM_URL}${COLLECTION}/EOSPlatform/_apis/wit/workItemTypes/Task?api-version=5.1`,
            `${ON_PREM_URL}${COLLECTION}/EOSPlatform/_apis/wit/workItemTypes/Bug?api-version=5.1`,
        ]);

        //everything is fresh now, a new render must not ask again
        WorkItemChildren.ensure("acc1", COLLECTION, [1, 2, 3, 4]);
        await WorkItemChildren.flushNow();
        expect(calls.filter((call) => call.url === BATCH_URL)).toHaveLength(1);
    });

    it("never throws when the account is gone", async () => {
        WorkItemChildren.ensure("missing", COLLECTION, [1]);
        await WorkItemChildren.flushNow();

        expect(WorkItemChildren.summary("missing", COLLECTION, [1])).toBeUndefined();
    });
});

describe("WorkItem.children", () => {
    it("carries the child ids the row needs to count them", () => {
        const query = makeQuery("acc1", COLLECTION, { queryId: "q-children" });

        const item = new WorkItem(
            {
                id: 1388,
                rev: 5,
                url: "",
                relations: [childLink(1522), parentLink(1390), childLink(41053)],
                _links: { html: { href: "" }, workItemType: { href: "" } },
                fields: {
                    "System.Title": "Parent",
                    "System.State": "Active",
                    "System.WorkItemType": "User Story",
                    "System.CreatedDate": "2026-01-01T10:00:00Z",
                },
            } as any,
            query,
            undefined
        );

        expect(item.childIds).toEqual([1522, 41053]);
    });
});
