import { useId } from 'react';

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from '../../icons';
import { cn } from '../../utils';
import { IconButton } from '../icon-button';
import { Select, SelectOption } from '../select';
import styles from './pagination.module.css';

import type { ReactNode } from 'react';

export interface IPaginationLabels {
  first: string;
  previous: string;
  next: string;
  last: string;
  pageSize: string;
}

interface IPaginationProps {
  /** Current page, starting at 1. */
  page: number;
  pageCount: number;
  pageSize: number;
  pageSizeOptions: number[];
  /** e.g. "Tổng số: 125". */
  totalText: ReactNode;
  /** e.g. "1 – 50"; see getPageRange. */
  rangeText: ReactNode;
  labels: IPaginationLabels;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  className?: string;
}

/** First and last row shown on a page (1-based), for the range text. */
export const getPageRange = (page: number, pageSize: number, total: number) =>
  total === 0
    ? { from: 0, to: 0 }
    : { from: (page - 1) * pageSize + 1, to: Math.min(page * pageSize, total) };

/** Figma "Pagination": total on the left; page size, range and page buttons on the right. */
export const Pagination = ({
  page,
  pageCount,
  pageSize,
  pageSizeOptions,
  totalText,
  rangeText,
  labels,
  onPageChange,
  onPageSizeChange,
  className,
}: IPaginationProps) => {
  const pageSizeId = useId();
  const isFirst = page <= 1;
  const isLast = page >= pageCount;

  return (
    <div className={cn(styles.pagination, className)}>
      <span className={styles.muted}>{totalText}</span>
      <div className={styles.pager}>
        <label className={styles.muted} htmlFor={pageSizeId}>
          {labels.pageSize}
        </label>
        <Select
          id={pageSizeId}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
          value={pageSize}
        >
          {pageSizeOptions.map((size) => (
            <SelectOption key={size} value={size}>
              {size}
            </SelectOption>
          ))}
        </Select>
        <span className={styles.range}>{rangeText}</span>
        <IconButton
          aria-label={labels.first}
          disabled={isFirst}
          onClick={() => onPageChange(1)}
          size="sm"
          variant="ghost"
        >
          <ChevronsLeftIcon />
        </IconButton>
        <IconButton
          aria-label={labels.previous}
          disabled={isFirst}
          onClick={() => onPageChange(page - 1)}
          size="sm"
          variant="ghost"
        >
          <ChevronLeftIcon />
        </IconButton>
        <IconButton
          aria-label={labels.next}
          disabled={isLast}
          onClick={() => onPageChange(page + 1)}
          size="sm"
          variant="ghost"
        >
          <ChevronRightIcon />
        </IconButton>
        <IconButton
          aria-label={labels.last}
          disabled={isLast}
          onClick={() => onPageChange(pageCount)}
          size="sm"
          variant="ghost"
        >
          <ChevronsRightIcon />
        </IconButton>
      </div>
    </div>
  );
};
