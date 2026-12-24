import { useTranslation } from 'react-i18next';

import { formatCodeAndName, useAccountingLookupsQuery } from '@/features/journal';

import { FilterSelect } from './balance-filter-fields';

import type { ICodedRef } from '@finny/shared';

const ALL = '';

interface ICashSourceFilterProps {
  className?: string;
  value: string | null;
  /** The cash source of the ledger on screen: the list only offers those in use. */
  selected: ICodedRef | null;
  /** The ledger still loads: whether the source is there is not known yet. */
  isLoading: boolean;
  onChange: (id: string | null) => void;
}

/** "Nguồn tiền" of "Sổ chi tiết" (FIN-13 UC 4.7 bước 4). */
export const CashSourceFilter = ({
  className,
  value,
  selected,
  isLoading,
  onChange,
}: ICashSourceFilterProps) => {
  const { t } = useTranslation('ledger');
  const inUse: readonly ICodedRef[] = useAccountingLookupsQuery().data?.cashSources ?? [];
  const isListed = value === null || inUse.some(({ id }) => id === value);
  // The value always has its option: without one the field would show "Tất cả" over a narrowed ledger.
  const unknownText = isLoading ? t('common:loading') : t('filter.unlistedCashSource');
  const unlisted = isListed
    ? []
    : [{ value, text: selected ? formatCodeAndName(selected) : unknownText }];

  return (
    <FilterSelect
      className={className}
      label={t('filter.cashSource')}
      onChange={(id) => onChange(id === ALL ? null : id)}
      value={value ?? ALL}
      options={[
        { value: ALL, text: t('filter.allCashSources') },
        ...unlisted,
        ...inUse.map((source) => ({ value: source.id, text: formatCodeAndName(source) })),
      ]}
    />
  );
};
