import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WorkItemsBlock } from "../components/work-items/WorkItemsBlock";
import type { IHierarchyNode } from "../helpers/work-item-tree";
import { WorkItem } from "../models/work-item";
import type { Query } from "../models/query";
import { useDataStore } from "../zustand/data";
import { useSettingsStore } from "../zustand/settings";
import { CLOUD_URL, makeAccount, makeQuery, makeWorkItem, resetStores, stubMatchMedia } from "./test-utils";

const mocks = vi.hoisted(() => ({ getList: vi.fn() }));

vi.mock("../api/client", () => ({
    getApi: () => ({ workItem: { getList: mocks.getList } }),
}));

vi.mock("../hooks/useQueryLoader", () => ({
    useQueryLoader: () => ({
        isLoading: false,
        routineStart: vi.fn(),
        errorMessage: undefined,
        hiddenCount: 0,
    }),
}));

vi.mock("../components/work-items/use-filtered-work-items", () => ({
    useFilteredWorkItems: (query: Query) =>
        useDataStore.getState().workItems.filter((wi) => wi._queryId === query.queryId),
}));

function node(id: number, parentId: number | null, depth: number, hasChildren = false): IHierarchyNode {
    return { id, parentId, depth, hasChildren };
}

function makeNode(query: Query, id: number, parentId: number | null, depth: number, hasChildren = false): WorkItem {
    const item = makeWorkItem(query, { id });
    item.depth = depth;
    item.parentId = parentId;
    item.hasChildren = hasChildren;
    return item;
}

/** 1 ─ 2 ─ 3, and a second root: the shape a `tree` query returns, all levels open. */
function seedTree(query: Query) {
    const nodes = [node(1, null, 0, true), node(2, 1, 1, true), node(3, 2, 2), node(4, null, 0)];

    useDataStore.setState({
        hierarchies: { [`${query.accountId}|${query.queryId}`]: { nodes, expanded: [1, 2] } },
        workItems: nodes.map((nodeOfId) =>
            makeNode(query, nodeOfId.id, nodeOfId.parentId, nodeOfId.depth, nodeOfId.hasChildren)
        ),
    });
}

/** Only the root is open: the level below it is not loaded yet. */
function seedClosedRoot(query: Query) {
    const nodes = [node(1, null, 0, true), node(2, 1, 1, true), node(3, 1, 1)];

    useDataStore.setState({
        hierarchies: { [`${query.accountId}|${query.queryId}`]: { nodes, expanded: [] } },
        workItems: [makeNode(query, 1, null, 0, true)],
    });
}

function rowIds() {
    return Array.from(document.querySelectorAll(".wiTreeTable .wi-flex-id .flex-start > span:last-child")).map(
        (span) => span.textContent
    );
}

beforeEach(() => {
    stubMatchMedia();
    resetStores();
    mocks.getList.mockReset();
    useSettingsStore.getState().setAccounts([makeAccount(CLOUD_URL, "acc-cloud")]);
    //the markers of the extra info are not what this file is about
    useSettingsStore.getState().setShowWorkItemExtraInfo(false);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe("a hierarchical query", () => {
    it("renders its items in a tree table, nested by depth", () => {
        const query = makeQuery("acc-cloud", "", { queryId: "q-tree" });
        seedTree(query);

        const { container } = render(<WorkItemsBlock query={query} />);

        expect(container.querySelector(".wiTreeTable")).not.toBeNull();
        expect(container.querySelectorAll(".wi-tree-indent")).toHaveLength(4);
        expect(container.querySelectorAll(".wi-tree-indent")[2].getAttribute("style")).toContain("padding-left: 32px");
    });

    it("gives a row with children an open/close control and a leaf an empty slot of the same width", () => {
        const query = makeQuery("acc-cloud", "", { queryId: "q-tree" });
        seedTree(query);

        const { container } = render(<WorkItemsBlock query={query} />);
        const toggles = container.querySelectorAll(".wi-tree-toggle");

        expect(toggles).toHaveLength(4);
        expect(toggles[0].className).toBe("wi-tree-toggle");
        expect(toggles[0].querySelector("i")?.className).toContain("angle down");
        expect(toggles[3].className).toContain("wi-tree-toggle-empty");
        expect(toggles[3].querySelector("i")).toBeNull();
    });

    it("closes a level and opens it again without asking the server", () => {
        const query = makeQuery("acc-cloud", "", { queryId: "q-tree" });
        seedTree(query);

        const { container } = render(<WorkItemsBlock query={query} />);
        expect(rowIds()).toHaveLength(4);

        fireEvent.click(container.querySelectorAll(".wi-tree-toggle")[0]);
        expect(rowIds()).toHaveLength(2);
        expect(container.querySelectorAll(".wi-tree-toggle")[0].querySelector("i")?.className).toContain("angle right");

        fireEvent.click(container.querySelectorAll(".wi-tree-toggle")[0]);
        expect(rowIds()).toHaveLength(4);
        expect(mocks.getList).not.toHaveBeenCalled();
    });

    it("loads the children of a closed level only when it is opened", async () => {
        const query = makeQuery("acc-cloud", "", { queryId: "q-tree" });
        seedClosedRoot(query);

        mocks.getList.mockImplementation(async (list: { id: number }[]) =>
            list.map((short) => makeNode(query, short.id, 1, 1, short.id === 2))
        );

        const { container } = render(<WorkItemsBlock query={query} />);
        expect(rowIds()).toEqual(["1"]);
        expect(mocks.getList).not.toHaveBeenCalled();

        fireEvent.click(container.querySelector(".wi-tree-toggle"));

        await waitFor(() => expect(rowIds()).toEqual(["1", "2", "3"]));
        //only the children of the opened level are asked for
        expect(mocks.getList.mock.calls[0][0].map((short: { id: number }) => short.id)).toEqual([2, 3]);
    });

    it("shows the level as loading while its children come in", async () => {
        const query = makeQuery("acc-cloud", "", { queryId: "q-tree" });
        seedClosedRoot(query);

        let resolve!: (items: WorkItem[]) => void;
        mocks.getList.mockImplementation(() => new Promise<WorkItem[]>((done) => (resolve = done)));

        const { container } = render(<WorkItemsBlock query={query} />);
        fireEvent.click(container.querySelector(".wi-tree-toggle"));

        await waitFor(() => expect(container.querySelector(".wi-tree-toggle-loading")).not.toBeNull());

        resolve([makeNode(query, 2, 1, 1, true), makeNode(query, 3, 1, 1)]);
        await waitFor(() => expect(container.querySelector(".wi-tree-toggle-loading")).toBeNull());
        expect(rowIds()).toEqual(["1", "2", "3"]);
    });

    it("closes the level again and says why when its children cannot be loaded", async () => {
        const query = makeQuery("acc-cloud", "", { queryId: "q-tree" });
        seedClosedRoot(query);

        mocks.getList.mockRejectedValue(new Error("network down"));

        const { container } = render(<WorkItemsBlock query={query} />);
        fireEvent.click(container.querySelector(".wi-tree-toggle"));

        await waitFor(() => expect(screen.getByText("network down")).not.toBeNull());
        expect(rowIds()).toEqual(["1"]);
        expect(container.querySelector(".wi-tree-toggle i")?.className).toContain("angle right");
    });

    it("keeps the order of the query instead of the sort pattern", () => {
        useSettingsStore.setState({ sortPattern: "id" });
        const query = makeQuery("acc-cloud", "", { queryId: "q-tree" });
        useDataStore.setState({
            hierarchies: {
                [`${query.accountId}|${query.queryId}`]: {
                    nodes: [node(10, null, 0, true), node(11, 10, 1), node(2, null, 0)],
                    expanded: [10],
                },
            },
            workItems: [
                makeNode(query, 10, null, 0, true),
                makeNode(query, 11, 10, 1),
                makeNode(query, 2, null, 0),
            ],
        });

        render(<WorkItemsBlock query={query} />);

        expect(rowIds()).toEqual(["10", "11", "2"]);
    });

    it("still draws a flat query as a plain table", () => {
        const query = makeQuery("acc-cloud", "", { queryId: "q-flat" });
        useDataStore.setState({ workItems: [makeWorkItem(query, { id: 1 }), makeWorkItem(query, { id: 2 })] });

        const { container } = render(<WorkItemsBlock query={query} />);

        expect(container.querySelector(".wiTreeTable")).toBeNull();
        expect(container.querySelectorAll(".wi-tree-indent")).toHaveLength(0);
        expect(screen.getAllByText("Test work item")).toHaveLength(2);
    });
});
