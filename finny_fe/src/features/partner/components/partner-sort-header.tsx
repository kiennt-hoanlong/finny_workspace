import { ESortDirection } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { GridSortHeaderCell } from '@mindra-ui';

import { usePartnerListParams } from '../use-partner-list';

import type { EPartnerSort } from '@finny/shared';

interface IPartnerSortHeaderProps {
  column: EPartnerSort;
  className?: string;
}

/**
 * A header that sorts the list by its column (UC 4.1 step 1): pressed once, up; again, down. The
 * order is kept in the URL and a new order starts at page one.
 */
export const PartnerSortHeader = ({ column, className }: IPartnerSortHeaderProps) => {
  const { t } = useTranslation('partner');
  const [{ sort, direction }, setParams] = usePartnerListParams();
  const isSorted = sort === column;
  const handleSort = (): void => {
    const isUp = isSorted && direction === ESortDirection.Asc;
    const next = isUp ? ESortDirection.Desc : ESortDirection.Asc;
    void setParams({ sort: column, direction: next, page: null });
  };

  return (
    <GridSortHeaderCell
      className={className}
      onSort={handleSort}
      sorted={isSorted ? direction : null}
    >
      {t(`list.column.${column}`)}
    </GridSortHeaderCell>
  );
};
