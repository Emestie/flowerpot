import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WorkItemBranchIndicator } from "../components/work-items/branch-indicator";
import { WorkItemRow } from "../components/work-items/WorkItemRow";
import { WorkItem, parseBranchRefs } from "../models/work-item";
import { useSettingsStore } from "../zustand/settings";
import { makeQuery, resetStores } from "./test-utils";

const PROJECT = "b51b8305-d1a4-4217-8352-bc63b41b0096";
const REPO = "5260e797-1bb1-4f00-9032-1c38ee1c7f05";
const OTHER_REPO = "fdae3d18-1dbd-4458-89a8-89aff56fb751";

function branchLink(name: string, options?: { project?: string; repo?: string; escape?: string }) {
    const project = options?.project ?? PROJECT;
    const repo = options?.repo ?? REPO;
    const escape = options?.escape ?? "%2F";

    return {
        rel: "ArtifactLink",
        url: `vstfs:///Git/Ref/${project}${escape}${repo}${escape}GB${name}`,
        attributes: { name: "Branch" },
    };
}

function makeItem(relations: { rel: string; url: string; attributes?: { name: string } }[]) {
    const query = makeQuery("acc1", "Collection2020", { queryId: "q-branch" });

    return new WorkItem(
        {
            id: 224758,
            rev: 3,
            url: "",
            relations,
            _links: { html: { href: "" }, workItemType: { href: "" } },
            fields: {
                "System.Title": "Vulnerability with a branch",
                "System.State": "Active",
                "System.WorkItemType": "Vulnerability",
                "System.CreatedDate": "2026-01-01T10:00:00Z",
            } as any,
        } as any,
        query,
        undefined
    );
}

afterEach(() => {
    cleanup();
    resetStores();
});

describe("parseBranchRefs", () => {
    it("reads a branch out of the artifact link and keeps the slashes of its name", () => {
        expect(parseBranchRefs([branchLink("m/vuln26")])).toEqual([
            { projectId: PROJECT, repoId: REPO, name: "m/vuln26" },
        ]);
    });

    it("decodes the separators case-insensitively, like the pull request parser does", () => {
        const refs = parseBranchRefs([branchLink("vuln26", { escape: "%2f" }), branchLink("other", { escape: "%2F" })]);

        expect(refs.map((ref) => ref.name)).toEqual(["vuln26", "other"]);
    });

    it("skips tags, commits and pull requests that share the artifact prefix", () => {
        const relations = [
            branchLink("keep"),
            { rel: "ArtifactLink", url: `vstfs:///Git/Ref/${PROJECT}%2F${REPO}%2FGTv1.0`, attributes: { name: "Tag" } },
            { rel: "ArtifactLink", url: `vstfs:///Git/Commit/${PROJECT}%2F${REPO}%2Fe7fa1080` },
            { rel: "ArtifactLink", url: `vstfs:///Git/PullRequestId/${PROJECT}%2F${REPO}%2F152547` },
        ];

        expect(parseBranchRefs(relations).map((ref) => ref.name)).toEqual(["keep"]);
    });

    it("drops the same branch linked twice, in any case of the guids", () => {
        const refs = parseBranchRefs([
            branchLink("m/vuln26"),
            branchLink("m/vuln26", { project: PROJECT.toUpperCase(), repo: REPO.toUpperCase() }),
        ]);

        expect(refs).toHaveLength(1);
    });

    it("keeps branches of different repositories apart", () => {
        const refs = parseBranchRefs([branchLink("m/vuln26"), branchLink("m/vuln26", { repo: OTHER_REPO })]);

        expect(refs).toHaveLength(2);
    });

    it("decodes a percent-encoded branch name", () => {
        expect(parseBranchRefs([branchLink("feature/a%20b")])[0].name).toBe("feature/a b");
    });

    it("returns nothing when the response carries no relations", () => {
        expect(parseBranchRefs(undefined)).toEqual([]);
        expect(parseBranchRefs([])).toEqual([]);
    });
});

describe("WorkItemBranchIndicator", () => {
    it("renders nothing for a work item without a branch", () => {
        const { container } = render(<WorkItemBranchIndicator workItem={makeItem([])} />);

        expect(container.querySelector(".wi-branch")).toBeNull();
    });

    it("shows the branch icon with the branch names in the hint", () => {
        const { container } = render(
            <WorkItemBranchIndicator workItem={makeItem([branchLink("m/vuln26"), branchLink("m/other")])} />
        );
        const marker = container.querySelector(".wi-branch") as HTMLElement;
        const icon = marker.querySelector("i") as HTMLElement;

        expect(icon.className).toContain("code branch");
        expect(marker.getAttribute("title")?.split("\n")).toEqual([
            "Branches attached to this work item",
            "m/vuln26",
            "m/other",
        ]);
    });

    it("keeps the hint short for a work item with many branches", () => {
        const relations = Array.from({ length: 8 }, (_, index) => branchLink("branch-" + index));
        const { container } = render(<WorkItemBranchIndicator workItem={makeItem(relations)} />);
        const lines = (container.querySelector(".wi-branch") as HTMLElement).getAttribute("title")?.split("\n");

        expect(lines).toHaveLength(7);
        expect(lines?.[6]).toBe("and 3 more");
    });

    it("keeps the text colour and has no click of its own", () => {
        const { container } = render(<WorkItemBranchIndicator workItem={makeItem([branchLink("m/vuln26")])} />);
        const marker = container.querySelector(".wi-branch") as HTMLElement;

        //no colour class and no handler: the marker only says that a branch is attached
        expect(marker.className).toBe("wi-branch");
        expect(marker.onclick).toBeNull();
    });
});

describe("branch indicator placement", () => {
    it("sits in the indicator block of a row, before the pull request marker", () => {
        const item = makeItem([
            branchLink("m/vuln26"),
            { rel: "ArtifactLink", url: `vstfs:///Git/PullRequestId/${PROJECT}%2F${REPO}%2F152547` },
        ]);
        const query = makeQuery("acc1", "Collection2020", { queryId: "q-branch" });

        const { container } = render(
            <table>
                <tbody>
                    <WorkItemRow item={item} query={query} isPermawatch={false} onUpdate={() => undefined} />
                </tbody>
            </table>
        );

        const indicators = container.querySelector(".wi-row-indicators") as HTMLElement;
        const branch = container.querySelector(".wi-branch") as HTMLElement;

        //the branch marker leads the block: branch, then the pull requests, then the children
        expect(branch.closest(".wi-row-indicators")).toBe(indicators);
        expect(indicators.firstElementChild).toBe(branch);
    });

    it("is hidden together with the other extra indicators when the setting is off", () => {
        useSettingsStore.getState().setShowWorkItemExtraInfo(false);
        const item = makeItem([branchLink("m/vuln26")]);
        const query = makeQuery("acc1", "Collection2020", { queryId: "q-branch" });

        const { container } = render(
            <table>
                <tbody>
                    <WorkItemRow item={item} query={query} isPermawatch={false} onUpdate={() => undefined} />
                </tbody>
            </table>
        );

        expect(container.querySelector(".wi-branch")).toBeNull();
        expect(container.querySelector(".wi-row-indicators")).toBeNull();
    });
});
