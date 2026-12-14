import { describe, expect, it } from "vitest";
import {
    buildTreeRows,
    collapsedHierarchyIds,
    initialExpandedIds,
    parseHierarchy,
    visibleHierarchyNodes,
    type IHierarchyNode,
    type ITreeRelation,
} from "../helpers/work-item-tree";

const CHILD = "System.LinkTypes.Hierarchy-Forward";
const PARENT = "System.LinkTypes.Hierarchy-Reverse";

function root(id: number): ITreeRelation {
    return { rel: null, source: null, target: { id } };
}

function link(parentId: number, childId: number, rel = CHILD): ITreeRelation {
    return { rel, source: { id: parentId }, target: { id: childId } };
}

describe("parseHierarchy", () => {
    it("rebuilds the nesting of a tree query out of its links", () => {
        //the server answers with links only, roots first, in parent-first order
        const nodes = parseHierarchy([root(1), link(1, 2), link(2, 3), link(2, 4), link(1, 5), root(6)]);

        expect(nodes).toEqual([
            { id: 1, parentId: null, depth: 0, hasChildren: true },
            { id: 2, parentId: 1, depth: 1, hasChildren: true },
            { id: 3, parentId: 2, depth: 2, hasChildren: false },
            { id: 4, parentId: 2, depth: 2, hasChildren: false },
            { id: 5, parentId: 1, depth: 1, hasChildren: false },
            { id: 6, parentId: null, depth: 0, hasChildren: false },
        ]);
    });

    it("reads a reverse link as the same edge", () => {
        const nodes = parseHierarchy([root(1), link(2, 1, PARENT)]);

        expect(nodes.map((node) => [node.id, node.parentId, node.depth])).toEqual([
            [1, null, 0],
            [2, 1, 1],
        ]);
    });

    it("skips the link types that do not nest anything", () => {
        const nodes = parseHierarchy([
            root(1),
            { rel: "System.LinkTypes.Related", source: { id: 1 }, target: { id: 2 } },
        ]);

        expect(nodes).toEqual([
            { id: 1, parentId: null, depth: 0, hasChildren: false },
            { id: 2, parentId: null, depth: 0, hasChildren: false },
        ]);
    });

    it("counts a child once when the server sends the same link twice", () => {
        const nodes = parseHierarchy([root(1), link(1, 2), link(1, 2)]);

        expect(nodes.map((node) => node.id)).toEqual([1, 2]);
    });

    it("shows an item that links back into its own subtree instead of dropping it", () => {
        //a cycle has no root, so nothing would be reachable from one
        const nodes = parseHierarchy([link(1, 2), link(2, 1)]);

        expect(nodes.map((node) => node.id).sort()).toEqual([1, 2]);
        expect(nodes[0].depth).toBe(0);
    });

    it("returns nothing for a flat result and for an empty one", () => {
        expect(parseHierarchy(undefined)).toEqual([]);
        expect(parseHierarchy([])).toEqual([]);
    });
});

const hierarchyNode = (id: number, parentId: number | null, depth: number, hasChildren = false): IHierarchyNode => ({
    id,
    parentId,
    depth,
    hasChildren,
});

describe("initialExpandedIds", () => {
    it("opens every level of a small tree, so it looks like it did before it was lazy", () => {
        const nodes = [
            hierarchyNode(1, null, 0, true),
            hierarchyNode(2, null, 0, true),
            hierarchyNode(3, 1, 1),
            hierarchyNode(4, 1, 1, true),
            hierarchyNode(5, 2, 1),
            hierarchyNode(6, 4, 2),
        ];

        //levels 0, 1 and 2 fit into the budget, so the nodes above them are open
        expect(initialExpandedIds(nodes)).toEqual([1, 2, 4]);
    });

    it("opens nothing but the top level of a tree that is too big to pull at once", () => {
        const nodes = Array.from({ length: 400 }, (_, index) => hierarchyNode(index + 1, null, 0, true));

        expect(initialExpandedIds(nodes)).toEqual([]);
    });

    it("stops before a level that would blow the budget", () => {
        //one root, five children, and a level of a thousand
        const nodes = [
            hierarchyNode(1, null, 0, true),
            ...[2, 3, 4, 5, 6].map((id) => hierarchyNode(id, 1, 1, true)),
            ...Array.from({ length: 1000 }, (_, index) => hierarchyNode(100 + index, 2, 2)),
        ];

        //level 1 (5 items) is fine, level 2 (1000) is not: only the root is open
        expect(initialExpandedIds(nodes)).toEqual([1]);
    });

    it("never opens more than three levels", () => {
        const nodes = [
            hierarchyNode(1, null, 0, true),
            hierarchyNode(2, 1, 1, true),
            hierarchyNode(3, 2, 2, true),
            hierarchyNode(4, 3, 3),
        ];

        expect(initialExpandedIds(nodes)).toEqual([1, 2]);
    });
});

describe("visibleHierarchyNodes", () => {
    const nodes = [
        hierarchyNode(1, null, 0, true),
        hierarchyNode(2, 1, 1, true),
        hierarchyNode(3, 2, 2),
        hierarchyNode(4, null, 0),
    ];

    it("loads the roots and everything under an open node", () => {
        expect(visibleHierarchyNodes(nodes, new Set([1, 2])).map((node) => node.id)).toEqual([1, 2, 3, 4]);
        expect(visibleHierarchyNodes(nodes, new Set([1])).map((node) => node.id)).toEqual([1, 2, 4]);
    });

    it("keeps a closed level and everything below it out", () => {
        expect(visibleHierarchyNodes(nodes, new Set()).map((node) => node.id)).toEqual([1, 4]);
    });
});

describe("collapsedHierarchyIds", () => {
    it("folds every node with children that is not open", () => {
        const nodes = [hierarchyNode(1, null, 0, true), hierarchyNode(2, 1, 1, true), hierarchyNode(3, null, 0)];

        expect([...collapsedHierarchyIds(nodes, new Set([1]))]).toEqual([2]);
        expect([...collapsedHierarchyIds(nodes, new Set([1, 2]))]).toEqual([]);
    });
});

describe("buildTreeRows", () => {
    const items = [
        { id: 1, parentId: null },
        { id: 2, parentId: 1 },
        { id: 3, parentId: 2 },
        { id: 4, parentId: 1 },
        { id: 5, parentId: null },
    ];

    const all = () => true;

    it("keeps the query order and gives every row the depth of its indent", () => {
        expect(buildTreeRows(items, all, new Set()).map((row) => [row.item.id, row.depth])).toEqual([
            [1, 0],
            [2, 1],
            [3, 2],
            [4, 1],
            [5, 0],
        ]);
    });

    it("drops the whole subtree of a collapsed row", () => {
        expect(buildTreeRows(items, all, new Set([2])).map((row) => row.item.id)).toEqual([1, 2, 4, 5]);
        expect(buildTreeRows(items, all, new Set([1])).map((row) => row.item.id)).toEqual([1, 5]);
    });

    it("moves a child of a filtered-out item up instead of indenting it under nothing", () => {
        const visible = (item: { id: number }) => item.id !== 2;

        expect(buildTreeRows(items, visible, new Set()).map((row) => [row.item.id, row.depth])).toEqual([
            [1, 0],
            [3, 1],
            [4, 1],
            [5, 0],
        ]);
    });

    it("folds the children of a parent that is filtered out as well", () => {
        const visible = (item: { id: number }) => item.id !== 2;

        //the child of a collapsed parent stays hidden even when its parent is not a row of its own
        expect(buildTreeRows(items, visible, new Set([2])).map((row) => row.item.id)).toEqual([1, 4, 5]);
    });

    it("does not loop on a parent chain that points back into itself", () => {
        const cyclic = [
            { id: 1, parentId: 2 },
            { id: 2, parentId: 1 },
        ];

        //the walk stops at the repeat; the loader never produces such a chain, it is a guard
        expect(buildTreeRows(cyclic, all, new Set()).map((row) => row.item.id)).toEqual([1, 2]);
    });
});
