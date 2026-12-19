import { afterEach, describe, expect, it, vi } from "vitest";
import { PullRequest } from "../models/pull-request";
import { createPullRequestLoaders } from "../modules/api-client/loaders/pull-request";
import type { IApiClientParams } from "../modules/api-client/create";
import { ON_PREM_URL, fakeLoader, resetStores } from "./test-utils";

afterEach(() => {
    resetStores();
    vi.clearAllMocks();
});

function makeParams(): IApiClientParams {
    return {
        getAccountId: () => "acc1",
        getAccessToken: () => "token",
        getTfsPath: () => ON_PREM_URL,
    };
}

function makePullRequest() {
    return new PullRequest(
        {
            pullRequestId: 42,
            createdBy: {
                id: "aad.user-id",
                displayName: "John Smith",
                uniqueName: "john@example.com",
                imageUrl: "avatar.png",
                descriptor: "aad.author-descriptor",
            },
            creationDate: "2026-01-01T10:00:00Z",
            isDraft: false,
            repository: { id: "repo1", name: "repo", project: { id: "p1", name: "proj" } },
            title: "PR title",
            url: "https://tfs/tfs/Collection2020/proj/_apis/git/repositories/repo/pullRequests/42",
            status: "active",
            reviewers: [],
            targetRefName: "refs/heads/main",
            sourceRefName: "refs/heads/feature/x",
            labels: [],
            mergeStatus: "succeeded",
            lastMergeSourceCommit: { commitId: "c0ffee", url: "u" },
        } as any,
        "Collection2020",
        "acc1",
        0
    );
}

/** `undefined` status is the PR description thread, deleted threads never reach the counts */
function makeThreads(statuses: (string | undefined)[], deletedStatuses: string[] = []) {
    return {
        value: [
            ...statuses.map((status, i) => ({ id: i + 1, isDeleted: false, status })),
            ...deletedStatuses.map((status, i) => ({ id: 100 + i, isDeleted: true, status })),
        ],
    };
}

describe("pull request comment counts", () => {
    it("counts won't fix and by design threads as resolved", async () => {
        const { loader, urls } = fakeLoader(() =>
            makeThreads([undefined, "active", "fixed", "wontFix", "closed", "byDesign", "pending"], ["active"])
        );
        const api = createPullRequestLoaders(makeParams(), loader);

        const { resolved, total } = await api.getCommentsCount(makePullRequest());

        //undefined (description) and deleted threads are not comment threads
        expect(total).toBe(6);
        //fixed, wontFix, closed, byDesign; active and pending still need an answer
        expect(resolved).toBe(4);
        expect(urls[0]).toContain("/pullRequests/42/threads");
    });

    it("matches the thread status case-insensitively", async () => {
        const { loader } = fakeLoader(() => makeThreads(["WontFix", "FIXED"]));
        const api = createPullRequestLoaders(makeParams(), loader);

        expect(await api.getCommentsCount(makePullRequest())).toEqual({ resolved: 2, total: 2 });
    });

    it("marks everything resolved once only closed threads remain", async () => {
        const { loader } = fakeLoader(() => makeThreads(["wontFix", "closed"]));
        const api = createPullRequestLoaders(makeParams(), loader);

        expect(await api.getCommentsCount(makePullRequest())).toEqual({ resolved: 2, total: 2 });
    });
});
