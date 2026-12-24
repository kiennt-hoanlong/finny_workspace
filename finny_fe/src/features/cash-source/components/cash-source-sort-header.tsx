import { useTranslation } from 'react-i18next';

import { GridSortHeaderCell } from '@mindra-ui';

import { useCashSourcePageParams } from '../hooks';

import type { TCashSourceSortKey } from '../search-params';

/**
 * A header that sorts the list by its column (FIN-02 mục 2.3 dòng 7): pressed once, up; again,
 * down. The order is kept in the URL and a new order starts at page one.
 */
export const CashSourceSortHeader = ({ column }: { column: TCashSourceSortKey }) => {
  const { t } = useTranslation('cashSource');
  const [{ sort, direction }, setParams] = useCashSourcePageParams();
  const isSorted = sort === column;
  const handleSort = (): void => {
    const next = isSorted && direction === 'asc' ? 'desc' : 'asc';
    void setParams({ sort: column, direction: next, page: null });
  };

  return (
    <GridSortHeaderCell onSort={handleSort} sorted={isSorted ? direction : null}>
      {t(`column.${column}`)}
    </GridSortHeaderCell>
  );
};
