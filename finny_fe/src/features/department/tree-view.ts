import { foldSearchText } from '@finny/shared';

import type { EDepartmentStatus, IDepartmentTreeRow } from '@finny/shared';

import type { TTreeNodeKind } from '@mindra-ui';

export interface IDepartmentTreeLine {
  row: IDepartmentTreeRow;
  kind: TTreeNodeKind;
}

/**
 * The lines of the tree on screen: the rows come depth first, and the rows under a closed
 * department are left out. A row with a deeper row right after it is a branch.
 */
export const getVisibleTreeLines = (
  rows: readonly IDepartmentTreeRow[],
  closedIds: ReadonlySet<string>,
): IDepartmentTreeLine[] => {
  const lines: IDepartmentTreeLine[] = [];
  let closedDepth: number | null = null;
  rows.forEach((row, index) => {
    if (closedDepth !== null && row.depth > closedDepth) return;
    const isClosed = closedIds.has(row.id);
    closedDepth = isClosed ? row.depth : null;
    const isBranch = (rows[index + 1]?.depth ?? -1) > row.depth;
    let kind: TTreeNodeKind = 'leaf';
    if (isBranch) kind = isClosed ? 'collapsed' : 'expanded';
    lines.push({ row, kind });
  });
  return lines;
};

export interface IDepartmentTreeFilter {
  q: string;
  /** `null` keeps every status. */
  status: EDepartmentStatus | null;
}

export interface IFilteredDepartmentTree {
  /** The rows found with every parent of theirs, so their place in the tree shows. */
  rows: IDepartmentTreeRow[];
  /** The parents shown only for that, whose status is not the one asked for. */
  dimmedIds: ReadonlySet<string>;
  /** The rows found, their parents left out. */
  matchCount: number;
}

/** What the search and the filter show of the tree (FIN-01 Bảng 3.8), in the order of the tree. */
export const filterDepartmentTree = (
  rows: readonly IDepartmentTreeRow[],
  { q, status }: IDepartmentTreeFilter,
): IFilteredDepartmentTree => {
  const words = foldSearchText(q);
  const isAsked = (row: IDepartmentTreeRow): boolean => status === null || row.status === status;
  const found = rows.filter(
    (row) =>
      isAsked(row) && [row.code, row.name].some((text) => foldSearchText(text).includes(words)),
  );
  const foundIds = new Set(found.map(({ id }) => id));
  const kept = new Set(foundIds);
  // From the last row up: a parent comes before the rows under it.
  [...rows].reverse().forEach(({ id, parentId }) => {
    if (kept.has(id) && parentId !== null) kept.add(parentId);
  });
  const shown = rows.filter(({ id }) => kept.has(id));
  return {
    rows: shown,
    dimmedIds: new Set(shown.filter((row) => !isAsked(row)).map(({ id }) => id)),
    matchCount: found.length,
  };
};
