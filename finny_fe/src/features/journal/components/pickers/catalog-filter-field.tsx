import { useTranslation } from 'react-i18next';

import { useBookFilterLookupsQuery } from '../../hooks';
import { FilterPickerField } from './filter-picker-field';

import type { IBookFilterLookups } from '@finny/shared';

interface ICatalogFilterFieldProps {
  catalog: Exclude<keyof IBookFilterLookups, 'authors'>;
  label: string;
  /** The id of the row chosen; `null` is "Tất cả". */
  value: string | null;
  onValueChange: (value: string | null) => void;
}

/**
 * A box of "Bộ lọc khác" of the books over one catalogue of the working company. A row out of use
 * is offered too, and says so: what was posted under it is still in the books.
 */
export const CatalogFilterField = ({ catalog, ...props }: ICatalogFilterFieldProps) => {
  const { t } = useTranslation('journal');
  const { data, error, isPending } = useBookFilterLookupsQuery();
  const outOfUse = catalog === 'projects' ? 'closed' : 'outOfUse';

  return (
    <FilterPickerField
      {...props}
      error={error}
      isLoading={isPending}
      options={(data?.[catalog] ?? []).map(({ id, code, name, isInUse }) => ({
        value: id,
        code,
        name: isInUse ? name : t(`pickers.filter.${outOfUse}`, { name }),
      }))}
    />
  );
};
