import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnNumber, getPageRange, Pagination } from '@mindra-ui';

import styles from './access-review.module.css';

import type { IPaginationMeta } from '@finny/shared';

const PAGE_SIZES = [ADMIN_LIST_PAGE_SIZE];

/** Every long list of FIN-01 has 50 rows a page (UC 4.12): the size select offers nothing else. */
const keepPageSize = (): void => {};

interface IReviewPaginationProps {
  meta: IPaginationMeta;
  onPageChange: (page: number) => void;
}

/** The footer of the three lists of UC 4.12 (Figma "Pagination"). */
export const ReviewPagination = ({ meta, onPageChange }: IReviewPaginationProps) => {
  const { t } = useTranslation('accessReview');
  const { from, to } = getPageRange(meta.page, ADMIN_LIST_PAGE_SIZE, meta.total);

  return (
    <Pagination
      className={styles.pagination}
      onPageChange={onPageChange}
      onPageSizeChange={keepPageSize}
      page={meta.page}
      pageCount={Math.max(1, meta.totalPages)}
      pageSize={ADMIN_LIST_PAGE_SIZE}
      pageSizeOptions={PAGE_SIZES}
      rangeText={`${formatVnNumber(from, 0)} – ${formatVnNumber(to, 0)}`}
      totalText={t('pagination.total', { total: formatVnNumber(meta.total, 0) })}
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
