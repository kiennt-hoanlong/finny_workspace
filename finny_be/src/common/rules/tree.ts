/** Walks of a tree held as "id → parent id": companies under their parent, departments. */

/**
 * Whether `id` is `ancestorId` or somewhere below it. Each node is visited once, so data that
 * already holds a cycle cannot make this loop.
 */
export const isAtOrBelow = (
  id: string,
  ancestorId: string,
  parentOf: ReadonlyMap<string, string | null>,
): boolean => {
  const seen = new Set<string>();
  let current: string | null | undefined = id;
  while (current && !seen.has(current)) {
    if (current === ancestorId) {
      return true;
    }
    seen.add(current);
    current = parentOf.get(current);
  }
  return false;
};

/** `rootId` and every node below it. */
export const collectSubtree = (
  rootId: string,
  parentOf: ReadonlyMap<string, string | null>,
): Set<string> => new Set([...parentOf.keys()].filter((id) => isAtOrBelow(id, rootId, parentOf)));

/** The nodes above `id`, its parent first. A cycle ends the walk, as in `isAtOrBelow`. */
export const collectAncestors = (
  id: string,
  parentOf: ReadonlyMap<string, string | null>,
): string[] => {
  const above = new Set<string>();
  let current = parentOf.get(id);
  while (current && current !== id && !above.has(current)) {
    above.add(current);
    current = parentOf.get(current);
  }
  return [...above];
};

export interface ITreeNode {
  id: string;
  parentId: string | null;
}

/**
 * The nodes depth first: each one followed by its children, siblings in the order of `nodes`. A
 * node whose parent is not among them starts a tree of its own.
 */
export const orderDepthFirst = <T extends ITreeNode>(
  nodes: readonly T[],
): { node: T; depth: number }[] => {
  const ids = new Set(nodes.map(({ id }) => id));
  const childrenOf = new Map<string | null, T[]>();
  nodes.forEach((node) => {
    const key = node.parentId !== null && ids.has(node.parentId) ? node.parentId : null;
    childrenOf.set(key, [...(childrenOf.get(key) ?? []), node]);
  });
  const ordered: { node: T; depth: number }[] = [];
  const visit = (parentId: string | null, depth: number): void => {
    (childrenOf.get(parentId) ?? []).forEach((node) => {
      ordered.push({ node, depth });
      visit(node.id, depth + 1);
    });
  };
  visit(null, 0);
  return ordered;
};
