import { ERecordHistoryChange } from '@finny/shared';

import type { IRecordHistoryChange, TRecordHistoryValue } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IHistoryEntryText } from '@/features/record-history';

const show = (value: TRecordHistoryValue): string => (typeof value === 'string' ? value : '');

/**
 * A row of the history of a department in words (Figma 824:15244). A new department is written
 * with the one it was created under.
 */
export const formatDepartmentHistoryEntry = (
  { change, field, before, after, parentName }: IRecordHistoryChange,
  t: TFunction<'department'>,
): IHistoryEntryText => {
  const isUpdate = change === ERecordHistoryChange.Updated;
  return {
    change: t(isUpdate && field ? `history.field.${field}` : `history.change.${change}`),
    before: show(before),
    after:
      parentName === null
        ? show(after)
        : t('history.createdUnder', { record: show(after), parent: parentName }),
  };
};
