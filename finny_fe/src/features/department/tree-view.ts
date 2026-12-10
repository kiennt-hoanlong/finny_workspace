import type { IDepartmentTreeRow } from '@finny/shared';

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
