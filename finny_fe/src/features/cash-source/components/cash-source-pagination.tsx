import { useTranslation } from 'react-i18next';

import { formatVnNumber, getPageRange, Pagination } from '@mindra-ui';

import { CASH_SOURCE_PAGE_SIZE } from '../config';
import styles from './cash-source.module.css';

const PAGE_SIZES = [CASH_SOURCE_PAGE_SIZE];

/** FIN-02 mục 2.3 dòng 7 fixes 50 rows a page: the size select offers nothing else. */
const keepPageSize = (): void => {};

interface ICashSourcePaginationProps {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** The footer of the list (Figma "Pagination"), once there is more than one page. */
export const CashSourcePagination = ({ page, total, onPageChange }: ICashSourcePaginationProps) => {
  const { t } = useTranslation('cashSource');
  const pageCount = Math.max(1, Math.ceil(total / CASH_SOURCE_PAGE_SIZE));
  const { from, to } = getPageRange(page, CASH_SOURCE_PAGE_SIZE, total);

  if (pageCount <= 1) return null;
  return (
    <Pagination
      className={styles.pagination}
      onPageChange={onPageChange}
      onPageSizeChange={keepPageSize}
      page={page}
      pageCount={pageCount}
      pageSize={CASH_SOURCE_PAGE_SIZE}
      pageSizeOptions={PAGE_SIZES}
      rangeText={`${formatVnNumber(from, 0)} – ${formatVnNumber(to, 0)}`}
      totalText={t('pagination.total', { total: formatVnNumber(total, 0) })}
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
