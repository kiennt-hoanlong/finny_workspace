import { useTranslation } from 'react-i18next';

import { formatVnNumber, GridPagination } from '@mindra-ui';

import { CASH_SOURCE_PAGE_SIZE } from '../config';

interface ICashSourcePaginationProps {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** The footer of the list (Figma "Pagination"): 50 rows a page (FIN-02 mục 2.3 dòng 7). */
export const CashSourcePagination = ({ page, total, onPageChange }: ICashSourcePaginationProps) => {
  const { t } = useTranslation('cashSource');

  return (
    <GridPagination
      onPageChange={onPageChange}
      page={page}
      pageSize={CASH_SOURCE_PAGE_SIZE}
      total={total}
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
