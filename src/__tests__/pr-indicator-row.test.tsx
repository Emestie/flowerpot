import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WorkItemPrIndicator } from "../components/work-items/pr-indicator";
import PullRequestStates from "../helpers/PullRequestStates";
import { WorkItem } from "../models/work-item";
import { PullRequest } from "../models/pull-request";
import { makeQuery, resetStores } from "./test-utils";

const PROJECT = "b51b8305-d1a4-4217-8352-bc63b41b0096";
const REPO = "fdae3d18-1dbd-4458-89a8-89aff56fb751";

function prLink(prId: number) {
    return {
        rel: "ArtifactLink",
        url: `vstfs:///Git/PullRequestId/${PROJECT}%2F${REPO}%2F${prId}`,
        attributes: { name: "Pull Request" },
    };
}

function makeItem(prIds: number[]) {
    const query = makeQuery("acc1", "Collection2020", { queryId: "q-marker" });

    return new WorkItem(
        {
            id: 233691,
            rev: 5,
            url: "",
            relations: prIds.map(prLink),
            _links: { html: { href: "" }, workItemType: { href: "" } },
            fields: {
                "System.Title": "WI with pull requests",
                "System.State": "New",
                "System.WorkItemType": "Bug",
                "System.CreatedDate": "2026-01-01T10:00:00Z",
            } as any,
        } as any,
        query,
        undefined
    );
}

function makePullRequest(prId: number, status: string, vote = 0) {
    return new PullRequest(
        {
            pullRequestId: prId,
            createdBy: { id: "u", displayName: "John Smith", uniqueName: "j@e.c", imageUrl: "", descriptor: "d" },
            creationDate: "2026-01-01T10:00:00Z",
            isDraft: false,
            repository: { id: REPO, name: "repo", project: { id: PROJECT, name: "proj" } },
            title: "PR " + prId,
            url: `https://tfs/tfs/Collection2020/proj/_apis/git/repositories/repo/pullRequests/${prId}`,
            status,
            reviewers: [{ displayName: "Jane", uniqueName: "jane", imageUrl: "", isRequired: true, vote, id: "r" }],
            targetRefName: "refs/heads/main",
            sourceRefName: "refs/heads/x",
            labels: [],
            mergeStatus: "succeeded" as const,
            lastMergeSourceCommit: { commitId: "c", url: "" },
        } as any,
        "Collection2020",
        "acc1",
        0
    );
}

afterEach(() => {
    cleanup();
    PullRequestStates.reset();
    resetStores();
});

describe("WorkItemPrIndicator", () => {
    it("renders nothing for a work item without pull requests", () => {
        const { container } = render(<WorkItemPrIndicator workItem={makeItem([])} accountId="acc1" />);

        expect(container.querySelector(".wiIndicatorPr")).toBeNull();
    });

    it("stays hidden until the state of a request is known", () => {
        const { container } = render(<WorkItemPrIndicator workItem={makeItem([152547])} accountId="acc1" />);

        expect(container.querySelector(".wiIndicatorPr")).toBeNull();
    });

    it("is green when every attached request landed", () => {
        const item = makeItem([152547, 151375]);
        PullRequestStates.seed("acc1", [makePullRequest(152547, "completed"), makePullRequest(151375, "completed")]);

        const { container } = render(<WorkItemPrIndicator workItem={item} accountId="acc1" />);
        const marker = container.querySelector(".wiIndicatorPr") as HTMLElement;

        expect(marker.classList.contains("wiIndicatorPrLanded")).toBe(true);
        expect(marker.getAttribute("title")).toContain("#152547 merged");
    });

    it("is yellow while any attached request is still open", () => {
        const item = makeItem([152547, 152530]);
        PullRequestStates.seed("acc1", [makePullRequest(152547, "completed"), makePullRequest(152530, "active")]);

        const { container } = render(<WorkItemPrIndicator workItem={item} accountId="acc1" />);
        const marker = container.querySelector(".wiIndicatorPr") as HTMLElement;

        expect(marker.classList.contains("wiIndicatorPrActive")).toBe(true);
        //the open request is listed first
        expect(marker.getAttribute("title")?.split("\n")[1]).toContain("#152530 in review");
    });

    it("is red when a request is rejected, even next to merged ones", () => {
        const item = makeItem([152547, 152530]);
        PullRequestStates.seed("acc1", [makePullRequest(152547, "completed"), makePullRequest(152530, "active", -10)]);

        const { container } = render(<WorkItemPrIndicator workItem={item} accountId="acc1" />);
        const marker = container.querySelector(".wiIndicatorPr") as HTMLElement;

        expect(marker.classList.contains("wiIndicatorPrRejected")).toBe(true);
    });

    it("ignores an abandoned request", () => {
        const item = makeItem([152547, 151375]);
        PullRequestStates.seed("acc1", [makePullRequest(152547, "completed"), makePullRequest(151375, "abandoned")]);

        const { container } = render(<WorkItemPrIndicator workItem={item} accountId="acc1" />);
        const marker = container.querySelector(".wiIndicatorPr") as HTMLElement;

        expect(marker.classList.contains("wiIndicatorPrLanded")).toBe(true);
    });
});
