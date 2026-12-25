import type { IRecordHistoryEntry, TRecordHistoryValue } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IHistoryEntryText } from '@/features/record-history';

/**
 * A row of the history of a user in words (FIN-01 UC 4.5 step 7). A role is written with the
 * company it is held at; an empty value stays empty.
 */
export const formatUserHistoryEntry = (
  { change, field, before, after, companyName }: IRecordHistoryEntry,
  t: TFunction<'user'>,
): IHistoryEntryText => {
  const show = (value: TRecordHistoryValue): string => {
    if (typeof value !== 'string') return '';
    return companyName === null
      ? value
      : t('history.roleAt', { role: value, company: companyName });
  };
  return {
    change: t(field === null ? `history.change.${change}` : `history.field.${field}`),
    before: show(before),
    after: show(after),
  };
};
