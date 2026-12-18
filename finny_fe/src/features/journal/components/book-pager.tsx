import { useTranslation } from 'react-i18next';

import { formatVnNumber, getPageRange, Pagination } from '@mindra-ui';

import type { IPaginationMeta } from '@finny/shared';

/** The API fixes the rows of a page: the size select offers nothing else. */
const keepPageSize = (): void => {};

/** What a list counts: the design writes it after the total ("Tổng số: 12 dòng", "Tổng số: 5 lượt"). */
export type TBookPagerUnit = 'rows' | 'runs';

const TOTAL_KEYS = {
  rows: 'pagination.totalRows',
  runs: 'pagination.totalRuns',
} as const satisfies Record<TBookPagerUnit, string>;

interface IBookPagerProps {
  /** `meta` of the page on screen. */
  meta: IPaginationMeta;
  /** Rows unless the list is one of runs (the reconciliation history). */
  unit?: TBookPagerUnit;
  onPageChange: (page: number) => void;
  className?: string;
}

/** The footer of every paged list of the "Kế toán" group (Figma "Pagination"). */
export const BookPager = ({ meta, unit = 'rows', onPageChange, className }: IBookPagerProps) => {
  const { t } = useTranslation('journal');
  const { from, to } = getPageRange(meta.page, meta.limit, meta.total);

  return (
    <Pagination
      className={className}
      onPageChange={onPageChange}
      onPageSizeChange={keepPageSize}
      page={meta.page}
      pageCount={Math.max(1, meta.totalPages)}
      pageSize={meta.limit}
      pageSizeOptions={[meta.limit]}
      rangeText={`${formatVnNumber(from, 0)} – ${formatVnNumber(to, 0)}`}
      totalText={t(TOTAL_KEYS[unit], { total: formatVnNumber(meta.total, 0) })}
      labels={{
        first: t('pagination.first'),
        previous: t('pagination.previous'),
        next: t('pagination.next'),
        last: t('pagination.last'),
        pageSize: t('pagination.pageSize'),
      }}
    />
  );
};
