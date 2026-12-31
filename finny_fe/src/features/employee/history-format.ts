import { ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';

import { formatIsoAsVnDate } from '@mindra-ui';

import type { IRecordHistoryChange, TRecordHistoryValue } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IHistoryEntryText } from '@/features/record-history';

const DAY_FIELDS: readonly (ERecordHistoryField | null)[] = [
  ERecordHistoryField.HireDate,
  ERecordHistoryField.ResignationDate,
  ERecordHistoryField.RehireDate,
];

/**
 * A row of the history of an employee record in words (QT-34 e, Figma 739:103059). The backend
 * masks the personal numbers, and sends a day as `YYYY-MM-DD`.
 */
export const formatEmployeeHistoryEntry = (
  { change, field, before, after }: IRecordHistoryChange,
  t: TFunction<'employee'>,
): IHistoryEntryText => {
  const isUpdate = change === ERecordHistoryChange.Updated;
  const show = (value: TRecordHistoryValue): string => {
    if (typeof value !== 'string') return '';
    return DAY_FIELDS.includes(field) ? formatIsoAsVnDate(value) : value;
  };
  return {
    change: t(isUpdate && field ? `history.field.${field}` : `history.change.${change}`),
    before: show(before),
    after: show(after),
  };
};
