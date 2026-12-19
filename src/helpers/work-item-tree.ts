import { CHILD_LINK_TYPE, PARENT_LINK_TYPE } from "../modules/api-client/types";

/**
 * A `workItemRelations` entry of a hierarchical ("tree") query result, read only far
 * enough to rebuild the tree: the link type and the two ends of the link.
 *
 * The query result of such a query carries no `workItems` at all, only links, and the
 * roots are the entries without a source.
 */
export interface ITreeRelation {
    rel?: string | null;
    source?: { id: number } | null;
    target?: { id: number } | null;
}

/** Where a work item sits in a hierarchical query. */
export interface IHierarchyNode {
    id: number;
    parentId: number | null;
    depth: number;
    hasChildren: boolean;
}

/** Guards against a malformed (cyclic) result; real hierarchies are far shallower. */
const MAX_DEPTH = 100;

/**
 * Rebuilds the tree of a hierarchical query out of its `workItemRelations`.
 * Returns the items in the order the query returned them (parents first, as the server
 * sends a `parentFirst` recursion), each with its parent, its depth and whether it has
 * children. A child that links back into its own subtree has no root of its own and is
 * shown as a root instead of disappearing.
 */
export function parseHierarchy(relations: ITreeRelation[] | undefined): IHierarchyNode[] {
    if (!relations?.length) return [];

    const children = new Map<number, number[]>();
    const parentOf = new Map<number, number>();
    const order: number[] = [];
    const seen = new Set<number>();

    //first appearance order: it is the order of the query itself
    const remember = (id: number) => {
        if (seen.has(id)) return;
        seen.add(id);
        order.push(id);
    };

    for (const relation of relations) {
        const source = relation?.source?.id;
        const target = relation?.target?.id;
        if (!target) continue;

        remember(target);
        if (source) remember(source);

        //a root: the link has no source at all
        if (!source || !relation.rel) continue;

        let parent: number;
        let child: number;

        if (relation.rel === CHILD_LINK_TYPE) {
            parent = source;
            child = target;
        } else if (relation.rel === PARENT_LINK_TYPE) {
            parent = target;
            child = source;
        } else {
            continue;
        }

        if (parent === child || parentOf.has(child)) continue;

        parentOf.set(child, parent);

        const siblings = children.get(parent);
        if (siblings) {
            if (!siblings.includes(child)) siblings.push(child);
        } else {
            children.set(parent, [child]);
        }
    }

    const nodes: IHierarchyNode[] = [];
    const visited = new Set<number>();

    const walk = (id: number, depth: number, parentId: number | null) => {
        if (visited.has(id) || depth > MAX_DEPTH) return;
        visited.add(id);

        const kids = children.get(id);
        nodes.push({ id, parentId, depth, hasChildren: !!kids?.length });

        if (!kids) return;
        for (const kid of kids) walk(kid, depth + 1, id);
    };

    for (const id of order) {
        if (parentOf.has(id)) continue;
        walk(id, 0, null);
    }

    //leftovers sit in a cycle and have no root to be reached from
    for (const id of order) {
        if (visited.has(id)) continue;
        walk(id, 0, null);
    }

    return nodes;
}

export interface ITreeRow<T> {
    item: T;
    depth: number;
}

/** How many levels of a tree a block opens on its own; the rest is loaded on expand. */
export const INITIAL_TREE_LEVELS = 3;

/** ...and only while the whole first screen stays this small. */
export const INITIAL_TREE_ITEMS = 300;

/**
 * The ids whose children are shown from the start: the levels that fit into the budget above
 * are loaded by the block itself, everything deeper waits for a click.
 *
 * A big query of a real project has thousands of items in its fourth level, so pulling all of
 * them is what made the first load hammer the server; the first levels are the summary the
 * user actually wants to see.
 */
export function initialExpandedIds(nodes: IHierarchyNode[]): number[] {
    if (!nodes.length) return [];

    const perLevel: number[] = [];
    for (const node of nodes) perLevel[node.depth] = (perLevel[node.depth] || 0) + 1;

    //the top level is always loaded: without it there is nothing to click
    let loadedLevels = 1;
    let total = perLevel[0] || 0;

    while (loadedLevels < INITIAL_TREE_LEVELS) {
        const next = perLevel[loadedLevels] || 0;
        if (!next || total + next > INITIAL_TREE_ITEMS) break;

        total += next;
        loadedLevels++;
    }

    //a node is "expanded" when the level below it is loaded
    return nodes.filter((node) => node.hasChildren && node.depth <= loadedLevels - 2).map((node) => node.id);
}

/**
 * The nodes to load: the roots, everything under an expanded node, and nothing under a
 * collapsed one. `nodes` must be in query order (parents before their children).
 */
export function visibleHierarchyNodes(nodes: IHierarchyNode[], expanded: ReadonlySet<number>): IHierarchyNode[] {
    const visible = new Set<number>();

    for (const node of nodes) {
        if (node.depth === 0) {
            visible.add(node.id);
            continue;
        }

        if (node.parentId !== null && visible.has(node.parentId) && expanded.has(node.parentId)) {
            visible.add(node.id);
        }
    }

    return nodes.filter((node) => visible.has(node.id));
}

/**
 * The ids buildTreeRows has to fold: a node with children whose level is not loaded, or that
 * the user closed again. A loaded child stays in the store until the next refresh, so folding
 * is what hides it.
 */
export function collapsedHierarchyIds(nodes: IHierarchyNode[], expanded: ReadonlySet<number>): Set<number> {
    const collapsed = new Set<number>();
    for (const node of nodes) {
        if (node.hasChildren && !expanded.has(node.id)) collapsed.add(node.id);
    }
    return collapsed;
}

/**
 * Turns the items of a hierarchical block into the rows to render.
 *
 * `items` must be in query order (parents before their children). A row is dropped when
 * the item itself is filtered out, and when any of its ancestors is folded. The depth of
 * a row counts only its *visible* ancestors, so a child of a filtered-out parent moves up
 * instead of being indented under nothing.
 */
export function buildTreeRows<T extends { id: number; parentId: number | null }>(
    items: T[],
    isVisible: (item: T) => boolean,
    collapsed: ReadonlySet<number>
): ITreeRow<T>[] {
    if (!items.length) return [];

    const byId = new Map<number, T>();
    for (const item of items) byId.set(item.id, item);

    const visible = new Set<number>();
    const rows: ITreeRow<T>[] = [];

    for (const item of items) {
        let depth = 0;
        let hiddenByParent = false;
        let parentId = item.parentId;
        const walked = new Set<number>();

        while (parentId !== null && parentId !== undefined && walked.size <= MAX_DEPTH) {
            if (walked.has(parentId)) break;
            walked.add(parentId);

            if (collapsed.has(parentId)) hiddenByParent = true;
            if (visible.has(parentId)) depth++;

            parentId = byId.get(parentId)?.parentId ?? null;
        }

        if (hiddenByParent || !isVisible(item)) continue;

        visible.add(item.id);
        rows.push({ item, depth });
    }

    return rows;
}
