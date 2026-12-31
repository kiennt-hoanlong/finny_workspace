import { ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';

import { formatOwnershipRatio } from './format';

import type { IRecordHistoryChange, TRecordHistoryValue } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IHistoryEntryText } from '@/features/record-history';

/**
 * A row of the history of a company in words (Figma 823:12096): a ratio as `92,00%`, yes or no in
 * words, and an empty value of a change as "(chưa có)". A new company has nothing before.
 */
export const formatCompanyHistoryEntry = (
  { change, field, before, after }: IRecordHistoryChange,
  t: TFunction<'company'>,
): IHistoryEntryText => {
  const isUpdate = change === ERecordHistoryChange.Updated;
  const show = (value: TRecordHistoryValue): string => {
    if (typeof value === 'boolean') return value ? t('yes') : t('no');
    if (value === null) return isUpdate ? t('history.unset') : '';
    return field === ERecordHistoryField.OwnershipRatio
      ? t('detail.percent', { ratio: formatOwnershipRatio(value) })
      : value;
  };
  return {
    change: t(isUpdate && field ? `history.field.${field}` : `history.change.${change}`),
    before: show(before),
    after: show(after),
  };
};
