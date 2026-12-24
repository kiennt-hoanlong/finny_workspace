import { MISA_ACCOUNT_PAGE_SIZE } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnNumber, GridPagination } from '@mindra-ui';

interface IMisaAccountPaginationProps {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** The footer of the list: 50 rows a page (FIN-02 mục 2.3 dòng 7). */
export const MisaAccountPagination = ({
  page,
  total,
  onPageChange,
}: IMisaAccountPaginationProps) => {
  const { t } = useTranslation('misaAccount');

  return (
    <GridPagination
      onPageChange={onPageChange}
      page={page}
      pageSize={MISA_ACCOUNT_PAGE_SIZE}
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
