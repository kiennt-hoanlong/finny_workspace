import { useState } from 'react';

/** A row of a tree table. The rows come depth first: a deeper row lies under the one before it. */
export interface ITreeRow {
  id: string;
  /** Only compared: it may start at 0 or at 1. */
  depth: number;
}

interface IFolds {
  closedIds: ReadonlySet<string>;
  /** The row a save asked to show, until a branch is opened or closed by hand. */
  revealedId: string | null;
  openedFor: string;
}

/**
 * The branches that hold a row, nearest first; none for a row that is not on the tree. They are
 * found by place, as the tree hides the rows under a closed branch.
 */
export const getTreeAncestorIds = (rows: readonly ITreeRow[], id: string): string[] => {
  const index = rows.findIndex((row) => row.id === id);
  const ancestors: string[] = [];
  let depth = rows[index]?.depth ?? 0;
  rows
    .slice(0, Math.max(index, 0))
    .reverse()
    .forEach((row) => {
      if (row.depth >= depth) return;
      ancestors.push(row.id);
      depth = row.depth;
    });
  return ancestors;
};

/**
 * The closed branches of a tree table. `reveal` opens the ones that hold a row just saved, also
 * when the row, or its new place, comes only with a later read. They stay open when the row leaves
 * the tree; the user may close them again. Every branch opens again when `filterKey` changes: a
 * closed one would hide what a search finds.
 */
export const useTreeFolds = (rows: readonly ITreeRow[], filterKey = '') => {
  const [{ closedIds, revealedId, openedFor }, setFolds] = useState<IFolds>({
    closedIds: new Set(),
    revealedId: null,
    openedFor: filterKey,
  });

  if (openedFor !== filterKey) {
    setFolds({ closedIds: new Set(), revealedId, openedFor: filterKey });
  }

  const hiding =
    revealedId === null
      ? []
      : getTreeAncestorIds(rows, revealedId).filter((id) => closedIds.has(id));
  // Set while rendering, as soon as the row is there: a search may take it away again.
  if (hiding.length > 0) {
    const open = new Set(hiding);
    setFolds((previous) => ({
      ...previous,
      closedIds: new Set([...previous.closedIds].filter((id) => !open.has(id))),
    }));
  }

  const toggle = (id: string): void =>
    setFolds((previous) => {
      const next = new Set(previous.closedIds);
      if (!next.delete(id)) next.add(id);
      return { ...previous, closedIds: next, revealedId: null };
    });
  const reveal = (id: string | null): void =>
    setFolds((previous) => ({ ...previous, revealedId: id }));

  return { closedIds, toggle, reveal };
};
