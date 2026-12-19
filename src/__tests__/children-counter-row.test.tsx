import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkItemChildrenCounter } from "../components/work-items/children-counter";
import { WorkItemCard } from "../components/work-items/WorkItemCard";
import { WorkItemRow } from "../components/work-items/WorkItemRow";
import PullRequestStates from "../helpers/PullRequestStates";
import WorkItemChildren, { TChildCategory } from "../helpers/WorkItemChildren";
import { PullRequest } from "../models/pull-request";
import { WorkItem } from "../models/work-item";
import { useSettingsStore } from "../zustand/settings";
import { makeQuery, resetStores } from "./test-utils";

const COLLECTION = "Collection2020";
const PROJECT = "b51b8305-d1a4-4217-8352-bc63b41b0096";
const REPO = "fdae3d18-1dbd-4458-89a8-89aff56fb751";
const PR_ID = 152547;

function childLink(id: number) {
    return {
        rel: "System.LinkTypes.Hierarchy-Forward",
        url: `https://msktfs.eos.ru:8443/tfs/${COLLECTION}/${PROJECT}/_apis/wit/workItems/${id}`,
        attributes: { name: "Child" },
    };
}

function prLink() {
    return {
        rel: "ArtifactLink",
        url: `vstfs:///Git/PullRequestId/${PROJECT}%2F${REPO}%2F${PR_ID}`,
        attributes: { name: "Pull Request" },
    };
}

function makePullRequest(prId: number, status: string) {
    return new PullRequest(
        {
            pullRequestId: prId,
            createdBy: { id: "u", displayName: "John Smith", uniqueName: "j@e.c", imageUrl: "", descriptor: "d" },
            creationDate: "2026-01-01T10:00:00Z",
            isDraft: false,
            repository: { id: REPO, name: "repo", project: { id: PROJECT, name: "proj" } },
            title: "PR " + prId,
            url: `https://tfs/tfs/${COLLECTION}/proj/_apis/git/repositories/repo/pullRequests/${prId}`,
            status,
            reviewers: [],
            targetRefName: "refs/heads/main",
            sourceRefName: "refs/heads/x",
            labels: [],
            mergeStatus: "succeeded" as const,
            lastMergeSourceCommit: { commitId: "c", url: "" },
        } as any,
        COLLECTION,
        "acc1",
        0
    );
}

function makeItem(childIds: number[], query = makeQuery("acc1", COLLECTION, { queryId: "q-children" })) {
    return new WorkItem(
        {
            id: 1388,
            rev: 5,
            url: "",
            relations: [...childIds.map(childLink), prLink()],
            _links: {
                html: { href: `https://msktfs.eos.ru:8443/tfs/${COLLECTION}/EOSPlatform/_workitems/edit/1388` },
                workItemType: { href: "" },
            },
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
}

function seed(id: number, state: string, category: TChildCategory, title = "Child " + id) {
    WorkItemChildren.seed("acc1", COLLECTION, [{ id, state, category, title, type: "Task" }]);
}

afterEach(() => {
    cleanup();
    WorkItemChildren.reset();
    PullRequestStates.reset();
    resetStores();
    vi.restoreAllMocks();
});

describe("WorkItemChildrenCounter", () => {
    it("renders nothing for an item without children", () => {
        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([])} accountId="acc1" />);

        expect(container.querySelector(".wi-children")).toBeNull();
    });

    it("stays hidden until the state of every child is known", () => {
        seed(1, "Closed", "Completed");

        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([1, 2])} accountId="acc1" />);

        expect(container.querySelector(".wi-children")).toBeNull();
    });

    it("shows the closed children out of all children", () => {
        seed(1, "Closed", "Completed");
        seed(2, "Ready for Review", "InProgress");
        seed(3, "New", "Proposed");

        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([1, 2, 3])} accountId="acc1" />);
        const counter = container.querySelector(".wi-children") as HTMLElement;

        expect(counter.textContent).toBe("1/3");
        //anything still open keeps the text colour, only a closed set turns green
        expect(counter.classList.contains("wi-children-green")).toBe(false);
    });

    it("stays plain while none of the children is closed", () => {
        seed(1, "New", "Proposed");
        seed(2, "Active", "InProgress");

        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([1, 2])} accountId="acc1" />);
        const counter = container.querySelector(".wi-children") as HTMLElement;

        expect(counter.textContent).toBe("0/2");
        expect(counter.classList.contains("wi-children-green")).toBe(false);
    });

    it("counts a resolved child as closed and a removed one not at all", () => {
        seed(1, "Closed", "Completed");
        seed(2, "Resolved", "Resolved");
        seed(3, "Removed", "Removed");

        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([1, 2, 3])} accountId="acc1" />);
        const counter = container.querySelector(".wi-children") as HTMLElement;

        expect(counter.textContent).toBe("2/2");
        expect(counter.classList.contains("wi-children-green")).toBe(true);
    });

    it("shows no counter when every child is removed", () => {
        seed(1, "Removed", "Removed");

        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([1])} accountId="acc1" />);

        expect(container.querySelector(".wi-children")).toBeNull();
    });

    it("describes the children in the hint, the open ones first", () => {
        seed(1, "Closed", "Completed", "Fix the documentation");
        seed(2, "Active", "InProgress", "Write the test");

        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([1, 2])} accountId="acc1" />);
        const lines = (container.querySelector(".wi-children") as HTMLElement).getAttribute("title")?.split("\n");

        expect(lines?.[0]).toBe("Child work items");
        expect(lines?.[1]).toBe("#2 Task Active: Write the test");
        expect(lines?.[2]).toBe("#1 Task Closed: Fix the documentation");
    });

    it("keeps the hint short for a parent with many children", () => {
        for (let id = 1; id <= 8; id++) seed(id, "Active", "InProgress");

        const { container } = render(
            <WorkItemChildrenCounter workItem={makeItem([1, 2, 3, 4, 5, 6, 7, 8])} accountId="acc1" />
        );
        const lines = (container.querySelector(".wi-children") as HTMLElement).getAttribute("title")?.split("\n");

        //the hint plus five children, then the rest as a count
        expect(lines).toHaveLength(7);
        expect(lines?.[6]).toBe("and 3 more");
    });

    it("shortens a long title", () => {
        seed(1, "Active", "InProgress", "x".repeat(200));

        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([1])} accountId="acc1" />);
        const line = (container.querySelector(".wi-children") as HTMLElement).getAttribute("title")?.split("\n")[1];

        expect(line).toContain("…");
        expect(line!.length).toBeLessThan(110);
    });

    it("has no click of its own, so a click goes through to the row", () => {
        seed(1, "Closed", "Completed");

        const { container } = render(<WorkItemChildrenCounter workItem={makeItem([1])} accountId="acc1" />);
        const counter = container.querySelector(".wi-children") as HTMLElement;

        //no handler: the row clears its unread mark as for any other click on the row
        expect(counter.onclick).toBeNull();
    });
});

describe("children counter placement", () => {
    it("sits at the right edge of the title cell, before the status", () => {
        seed(1, "Closed", "Completed");
        PullRequestStates.seed("acc1", [makePullRequest(PR_ID, "completed")]);

        const query = makeQuery("acc1", COLLECTION, { queryId: "q-children" });
        const item = makeItem([1], query);

        const { container } = render(
            <table>
                <tbody>
                    <WorkItemRow item={item} query={query} isPermawatch={false} onUpdate={() => undefined} />
                </tbody>
            </table>
        );

        const indicators = container.querySelector(".wi-row-indicators") as HTMLElement;
        const titleCell = indicators.closest("td") as HTMLElement;
        const marker = container.querySelector(".wiIndicatorPr") as HTMLElement;
        const counter = container.querySelector(".wi-children") as HTMLElement;
        const statusCell = (container.querySelector(".wiStatusChanger") as HTMLElement).closest("td");

        //both indicators share the block, the title cell no longer holds the branch marker separately
        expect(marker.closest(".wi-row-indicators")).toBe(indicators);
        expect(counter.closest(".wi-row-indicators")).toBe(indicators);

        //the badges are the second half of a flex row, so they centre against a multi-line title
        const row = indicators.closest(".wi-title-row") as HTMLElement;
        expect(row).toBeTruthy();
        expect(row.children[0].classList.contains("wi-title-body")).toBe(true);
        expect(row.children[1]).toBe(indicators);
        expect(row.closest("td")).toBe(titleCell);
        expect(titleCell.nextElementSibling).toBe(statusCell);

        //no extra table column: an empty badge must not take width from the title
        expect(container.querySelector(".wi-indicators-cell")).toBeNull();
        expect(container.querySelectorAll("td")).toHaveLength(5);
    });

    it("keeps both indicators before the status on a card", () => {
        seed(1, "Closed", "Completed");
        PullRequestStates.seed("acc1", [makePullRequest(PR_ID, "completed")]);

        const query = makeQuery("acc1", COLLECTION, { queryId: "q-children" });
        const item = makeItem([1], query);

        const { container } = render(
            <WorkItemCard item={item} query={query} isPermawatch={false} onUpdate={() => undefined} />
        );

        const actions = container.querySelector(".wi-card-actions") as HTMLElement;
        const counter = container.querySelector(".wi-children") as HTMLElement;
        const marker = container.querySelector(".wiIndicatorPr") as HTMLElement;
        const status = container.querySelector(".wiStatusChanger") as HTMLElement;

        expect(counter.closest(".wi-card-actions")).toBe(actions);
        expect(marker.closest(".wi-card-actions")).toBe(actions);
        expect(marker.compareDocumentPosition(counter) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
        expect(counter.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    });
});

describe("the extra work item info setting", () => {
    it("is on by default", () => {
        expect(useSettingsStore.getState().showWorkItemExtraInfo).toBe(true);
    });

    it("hides both indicators of a row when turned off", () => {
        seed(1, "Closed", "Completed");
        PullRequestStates.seed("acc1", [makePullRequest(PR_ID, "completed")]);
        useSettingsStore.getState().setShowWorkItemExtraInfo(false);

        const query = makeQuery("acc1", COLLECTION, { queryId: "q-children" });
        const item = makeItem([1], query);

        const { container } = render(
            <table>
                <tbody>
                    <WorkItemRow item={item} query={query} isPermawatch={false} onUpdate={() => undefined} />
                </tbody>
            </table>
        );

        expect(container.querySelector(".wi-row-indicators")).toBeNull();
        expect(container.querySelector(".wiIndicatorPr")).toBeNull();
        expect(container.querySelector(".wi-children")).toBeNull();
    });

    it("hides both indicators of a card when turned off", () => {
        seed(1, "Closed", "Completed");
        PullRequestStates.seed("acc1", [makePullRequest(PR_ID, "completed")]);
        useSettingsStore.getState().setShowWorkItemExtraInfo(false);

        const query = makeQuery("acc1", COLLECTION, { queryId: "q-children" });
        const item = makeItem([1], query);

        const { container } = render(
            <WorkItemCard item={item} query={query} isPermawatch={false} onUpdate={() => undefined} />
        );

        expect(container.querySelector(".wiIndicatorPr")).toBeNull();
        expect(container.querySelector(".wi-children")).toBeNull();
    });

    it("does not touch the counter cache while it is off", () => {
        seed(1, "Active", "InProgress");
        useSettingsStore.getState().setShowWorkItemExtraInfo(false);

        const ensure = vi.spyOn(WorkItemChildren, "ensure");
        const query = makeQuery("acc1", COLLECTION, { queryId: "q-children" });

        render(
            <table>
                <tbody>
                    <WorkItemRow
                        item={makeItem([1], query)}
                        query={query}
                        isPermawatch={false}
                        onUpdate={() => undefined}
                    />
                </tbody>
            </table>
        );

        expect(ensure).not.toHaveBeenCalled();
    });
});
