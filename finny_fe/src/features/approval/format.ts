import { ECashSourceKind, ECashSourceStatus } from '@finny/shared';

import { formatVnDateTime } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import type { IApprovalChange } from '@finny/shared';
import type { TFunction } from 'i18next';

/** `dd/mm/yyyy hh:mm` in Vietnam time (Bảng 4.9b rows 5 and 7). */
export const formatApprovalTime = (iso: string): string => formatVnDateTime(new Date(iso));

const isCashSourceKind = (value: string): value is ECashSourceKind =>
  Object.values<string>(ECashSourceKind).includes(value);

const isCashSourceStatus = (value: string): value is ECashSourceStatus =>
  Object.values<string>(ECashSourceStatus).includes(value);

/** A value of the change as read: a kind or a status by its name, an amount with its dots. */
const formatChangeValue = (field: string, value: string, t: TFunction<'approval'>): string => {
  if (field === 'kind' && isCashSourceKind(value)) return t(`cashSourceKind.${value}`);
  if (field === 'status' && isCashSourceStatus(value)) return t(`cashSourceStatus.${value}`);
  const amount = Number(value);
  if (field === 'maxCashBalance' && Number.isFinite(amount)) {
    return formatVnNumber(amount, value.split('.')[1]?.length ?? 0);
  }
  return value;
};

/**
 * One line of "Nội dung" (Bảng 4.9b row 4): the field, then its value, or its value before and
 * after: "Người giữ quỹ: Trần Thu → Lê Hà".
 */
export const formatApprovalChange = (
  { field, before, after }: IApprovalChange,
  t: TFunction<'approval'>,
): string => {
  const label = t(`changeField.${field}`, { defaultValue: field });
  const write = (value: string | null): string =>
    value === null ? '' : formatChangeValue(field, value, t);
  return before === null
    ? t('detail.changeAdded', { label, after: write(after) })
    : t('detail.changeMoved', { label, before: write(before), after: write(after) });
};
