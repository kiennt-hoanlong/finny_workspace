import type { ITrialBalanceRow } from '@finny/shared';

import type { TTreeNodeKind } from '@mindra-ui';

/** A row of the trial balance as the tree draws it. */
export interface ITrialBalanceLine {
  row: ITrialBalanceRow;
  kind: TTreeNodeKind;
  /** 0 at the top of the tree. */
  depth: number;
}

/**
 * The rows on screen (UC 4.8 bước 3): a parent hides its children until it is opened, and the
 * tree starts closed. A row is shown when every account above it is open. A row whose parent is
 * not among the rows stands at the top rather than out of reach.
 */
export const getTrialBalanceLines = (
  rows: readonly ITrialBalanceRow[],
  openIds: ReadonlySet<string>,
): ITrialBalanceLine[] => {
  const rowsById = new Map(rows.map((row) => [row.account.id, row]));
  const parentIds = new Set(rows.map((row) => row.parentId));
  const getParent = ({ parentId }: ITrialBalanceRow): ITrialBalanceRow | undefined =>
    parentId === null ? undefined : rowsById.get(parentId);
  const isShown = (row: ITrialBalanceRow): boolean => {
    const parent = getParent(row);
    return parent === undefined || (openIds.has(parent.account.id) && isShown(parent));
  };
  const getKind = (id: string): TTreeNodeKind => {
    if (!parentIds.has(id)) return 'leaf';
    return openIds.has(id) ? 'expanded' : 'collapsed';
  };

  return rows.filter(isShown).map((row) => ({
    row,
    kind: getKind(row.account.id),
    depth: getParent(row) ? row.level - 1 : 0,
  }));
};
