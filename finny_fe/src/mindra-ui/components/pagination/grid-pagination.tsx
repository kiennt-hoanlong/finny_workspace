import { formatVnNumber } from '../../utils';
import styles from './grid-pagination.module.css';
import { getPageRange, Pagination } from './pagination';

import type { ReactNode } from 'react';

import type { IPaginationLabels } from './pagination';

/** The size is fixed: the select offers nothing else. */
const keepPageSize = (): void => {};

interface IGridPaginationProps {
  /** Current page, starting at 1. */
  page: number;
  /** How many rows there are on every page together. */
  total: number;
  pageSize: number;
  /** e.g. "Tổng số: 125". */
  totalText: ReactNode;
  labels: IPaginationLabels;
  onPageChange: (page: number) => void;
}

/** The footer of a grid in a card, for a fixed page size: there once a second page is. */
export const GridPagination = ({
  page,
  total,
  pageSize,
  totalText,
  labels,
  onPageChange,
}: IGridPaginationProps) => {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const { from, to } = getPageRange(page, pageSize, total);

  if (pageCount <= 1) return null;
  return (
    <Pagination
      className={styles.footer}
      labels={labels}
      onPageChange={onPageChange}
      onPageSizeChange={keepPageSize}
      page={page}
      pageCount={pageCount}
      pageSize={pageSize}
      pageSizeOptions={[pageSize]}
      rangeText={`${formatVnNumber(from, 0)} – ${formatVnNumber(to, 0)}`}
      totalText={totalText}
    />
  );
};
