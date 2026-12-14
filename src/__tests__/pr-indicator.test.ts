import { afterEach, describe, expect, it, vi } from "vitest";
import PullRequestStates, {
    aggregatePullRequestStates,
    stateOfPullRequest,
    TPullRequestState,
} from "../helpers/PullRequestStates";
import { parsePullRequestRefs } from "../models/work-item";
import { PullRequest } from "../models/pull-request";
import { useSettingsStore } from "../zustand/settings";
import { CLOUD_URL, makeAccount, makeJsonResponse, resetStores } from "./test-utils";

const PROJECT = "b51b8305-d1a4-4217-8352-bc63b41b0096";
const REPO = "fdae3d18-1dbd-4458-89a8-89aff56fb751";

function artifactLink(url: string) {
    return { rel: "ArtifactLink", url, attributes: { name: "Pull Request" } };
}

afterEach(() => {
    PullRequestStates.reset();
    resetStores();
    vi.unstubAllGlobals();
});

describe("PullRequestStates.ensure", () => {
    it("drains a big block a few requests at a time", async () => {
        useSettingsStore.getState().setAccounts([makeAccount(CLOUD_URL, "acc1")]);

        let inFlight = 0;
        let maxInFlight = 0;

        vi.stubGlobal(
            "fetch",
            vi.fn(async () => {
                inFlight++;
                maxInFlight = Math.max(maxInFlight, inFlight);
                await new Promise((resolve) => setTimeout(resolve, 5));
                inFlight--;
                //a body the model cannot read is fine here: the queue only has to drain
                return makeJsonResponse({ status: "completed", reviewers: [] });
            })
        );

        const refs = Array.from({ length: 10 }, (_, index) => ({ projectId: PROJECT, repoId: REPO, prId: index + 1 }));
        PullRequestStates.ensure("acc1", "Collection2020", refs);

        await new Promise((resolve) => setTimeout(resolve, 300));

        expect(maxInFlight).toBeGreaterThan(1);
        expect(maxInFlight).toBeLessThanOrEqual(4);
    });
});

describe("parsePullRequestRefs", () => {
    it("reads pull request artifact links and ignores the other artifacts", () => {
        const refs = parsePullRequestRefs([
            artifactLink(`vstfs:///Git/PullRequestId/${PROJECT}%2F${REPO}%2F152547`),
            artifactLink(`vstfs:///Git/Commit/${PROJECT}%2F${REPO}%2Fe7fa10801c86aac825c07f773b4ec89f0d925190`),
            artifactLink(`vstfs:///Build/Build/12345`),
            artifactLink(`vstfs:///Git/Ref/${PROJECT}%2F${REPO}%2Frefs`),
            { rel: "System.LinkTypes.Related", url: "https://tfs/tfs/Collection2020/_apis/wit/workItems/1" },
        ]);

        expect(refs).toEqual([{ projectId: PROJECT, repoId: REPO, prId: 152547 }]);
    });

    it("accepts the lower-case escape the server sometimes returns", () => {
        //both spellings occur in the same payload of one work item
        const refs = parsePullRequestRefs([artifactLink(`vstfs:///Git/PullRequestId/${PROJECT}%2f${REPO}%2f152439`)]);

        expect(refs).toEqual([{ projectId: PROJECT, repoId: REPO, prId: 152439 }]);
    });

    it("keeps every distinct pull request in order and drops duplicates", () => {
        const refs = parsePullRequestRefs([
            artifactLink(`vstfs:///Git/PullRequestId/${PROJECT}%2F${REPO}%2F151375`),
            artifactLink(`vstfs:///Git/PullRequestId/${PROJECT}%2F${REPO}%2F152547`),
            artifactLink(`vstfs:///Git/PullRequestId/${PROJECT.toUpperCase()}%2F${REPO.toUpperCase()}%2F152547`),
        ]);

        expect(refs.map((ref) => ref.prId)).toEqual([151375, 152547]);
    });

    it("returns nothing for a response that was not expanded with relations", () => {
        expect(parsePullRequestRefs(undefined)).toEqual([]);
        expect(parsePullRequestRefs([])).toEqual([]);
    });
});

describe("stateOfPullRequest", () => {
    const reviewers = (votes: number[]) => votes.map((vote) => ({ vote }));

    it("marks merged and abandoned requests", () => {
        expect(stateOfPullRequest({ status: "completed", reviewers: reviewers([10]) })).toBe("landed");
        expect(stateOfPullRequest({ status: "abandoned", reviewers: [] })).toBe("abandoned");
    });

    it("marks a rejected review red even next to approvals", () => {
        expect(stateOfPullRequest({ status: "active", reviewers: reviewers([10, 0, -10]) })).toBe("rejected");
    });

    it("keeps a request that only waits for the author active", () => {
        // -5 is "waiting for author", it does not make the request rejected
        expect(stateOfPullRequest({ status: "active", reviewers: reviewers([-5, 0]) })).toBe("active");
    });

    it("treats an unreviewed request as active", () => {
        expect(stateOfPullRequest({ status: "active", reviewers: [] })).toBe("active");
    });

    it("ignores votes of a merged request", () => {
        expect(stateOfPullRequest({ status: "completed", reviewers: reviewers([-10]) })).toBe("landed");
    });
});

describe("aggregatePullRequestStates", () => {
    it("lets a rejected request win over everything", () => {
        const states: TPullRequestState[] = ["landed", "active", "rejected"];
        expect(aggregatePullRequestStates(states)).toBe("red");
    });

    it("is yellow while any attached request is still open", () => {
        expect(aggregatePullRequestStates(["landed", "active"])).toBe("yellow");
    });

    it("is green only when every attached request landed", () => {
        expect(aggregatePullRequestStates(["landed", "landed"])).toBe("green");
    });

    it("ignores abandoned requests", () => {
        expect(aggregatePullRequestStates(["landed", "abandoned"])).toBe("green");
        expect(aggregatePullRequestStates(["abandoned"])).toBeUndefined();
    });

    it("shows nothing when no request is known", () => {
        expect(aggregatePullRequestStates([])).toBeUndefined();
    });
});

describe("PullRequestStates cache", () => {
    const ref = { projectId: PROJECT, repoId: REPO, prId: 152547 };

    function makePullRequest(status: string, vote: number) {
        return new PullRequest(
            {
                pullRequestId: ref.prId,
                createdBy: {
                    id: "u1",
                    displayName: "John Smith",
                    uniqueName: "john@example.com",
                    imageUrl: "",
                    descriptor: "d1",
                },
                creationDate: "2026-01-01T10:00:00Z",
                isDraft: false,
                repository: { id: REPO, name: "repo", project: { id: PROJECT, name: "proj" } },
                title: "PR title",
                url: `https://tfs/tfs/Collection2020/proj/_apis/git/repositories/repo/pullRequests/${ref.prId}`,
                status,
                reviewers: [
                    {
                        displayName: "Jane Doe",
                        uniqueName: "jane@example.com",
                        imageUrl: "",
                        isRequired: true,
                        vote,
                        id: "r1",
                    },
                ],
                targetRefName: "refs/heads/main",
                sourceRefName: "refs/heads/feature/x",
                labels: [],
                mergeStatus: "succeeded" as const,
                lastMergeSourceCommit: { commitId: "c0ffee", url: "" },
            } as any,
            "Collection2020",
            "acc1",
            0
        );
    }

    it("is seeded by the pull request list the block already fetched", () => {
        PullRequestStates.seed("acc1", [makePullRequest("completed", 10)]);

        expect(PullRequestStates.get("acc1", ref)).toBe("landed");
        expect(PullRequestStates.snapshot("acc1", [ref])).toBe("landed");
    });

    it("reports unknown refs as a dash so the indicator stays hidden", () => {
        expect(PullRequestStates.snapshot("acc1", [ref])).toBe("-");
        expect(PullRequestStates.describe("acc1", [ref])).toEqual([]);
    });

    it("keeps the url of the request so the indicator can open it", () => {
        PullRequestStates.seed("acc1", [makePullRequest("active", 0)]);

        const [view] = PullRequestStates.describe("acc1", [ref]);
        expect(view.state).toBe("active");
        expect(view.url).toContain(`/pullrequest/${ref.prId}`);
    });

    it("replaces an old state with the fresh one", () => {
        PullRequestStates.seed("acc1", [makePullRequest("active", 0)]);
        PullRequestStates.seed("acc1", [makePullRequest("completed", 10)]);

        expect(PullRequestStates.get("acc1", ref)).toBe("landed");
    });
});
