import { ChevronDownIcon, ChevronUpIcon, SortIcon } from '../../icons';
import { GridHeaderCell } from './data-grid';
import styles from './data-grid.module.css';

import type { ReactNode } from 'react';

export type TGridSortDirection = 'asc' | 'desc';

const SORTED = {
  asc: { announced: 'ascending', Icon: ChevronUpIcon },
  desc: { announced: 'descending', Icon: ChevronDownIcon },
} as const;

interface IGridSortHeaderCellProps {
  /** How the rows are sorted by this column now; `null` when they are by another. */
  sorted: TGridSortDirection | null;
  onSort: () => void;
  /** The name of the column. */
  children: ReactNode;
  className?: string;
}

/** A header pressed to sort the rows by its column. The caller decides the next direction. */
export const GridSortHeaderCell = ({
  sorted,
  onSort,
  children,
  className,
}: IGridSortHeaderCellProps) => {
  const state = sorted === null ? null : SORTED[sorted];
  const Icon = state?.Icon ?? SortIcon;

  return (
    <GridHeaderCell aria-sort={state?.announced} className={className}>
      <button className={styles.sortButton} onClick={onSort} type="button">
        {children}
        <Icon aria-hidden="true" />
      </button>
    </GridHeaderCell>
  );
};
