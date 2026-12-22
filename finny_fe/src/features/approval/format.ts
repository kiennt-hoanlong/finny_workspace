import {
  EApprovalTargetType,
  ECashSourceKind,
  ECashSourceStatus,
  EControlSettingKey,
  ELockStatus,
} from '@finny/shared';

import { formatVnDateTime } from '@/lib';
import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import type { IApprovalChange, IApprovalRequest } from '@finny/shared';
import type { TFunction } from 'i18next';

const isControlSettingKey = (value: string): value is EControlSettingKey =>
  Object.values<string>(EControlSettingKey).includes(value);

const PERIOD_LABEL = /^(\d{4})-(\d{2})$/;

/** The label sent for a target, as the screen writes it: a period `2027-12` is `12/2027`. */
const writeTargetLabel = (targetType: EApprovalTargetType, label: string): string => {
  const period = targetType === EApprovalTargetType.AccountingPeriod && PERIOD_LABEL.exec(label);
  return period ? `${period[2]}/${period[1]}` : label;
};

/**
 * "Bản ghi đích" (Bảng 4.9b). A control setting is named from its key, `<companyId>:<key>`, so it
 * reads in the viewer's language; other records by the label the backend sent.
 */
export const formatApprovalTarget = (
  {
    targetType,
    targetLabel,
    targetId,
  }: Pick<IApprovalRequest, 'targetType' | 'targetLabel' | 'targetId'>,
  t: TFunction<'approval'>,
): string => {
  const settingKey = targetId?.split(':').at(-1) ?? '';
  const label =
    targetType === EApprovalTargetType.ControlSetting && isControlSettingKey(settingKey)
      ? t(`changeField.${settingKey}`)
      : writeTargetLabel(targetType, targetLabel);
  return t(`target.${targetType}`, { label });
};

/** `dd/mm/yyyy hh:mm` in Vietnam time (Bảng 4.9b rows 5 and 7). */
export const formatApprovalTime = (iso: string): string => formatVnDateTime(new Date(iso));

const isCashSourceKind = (value: string): value is ECashSourceKind =>
  Object.values<string>(ECashSourceKind).includes(value);

const isCashSourceStatus = (value: string): value is ECashSourceStatus =>
  Object.values<string>(ECashSourceStatus).includes(value);

const isLockStatus = (value: string): value is ELockStatus =>
  Object.values<string>(ELockStatus).includes(value);

/** A value of the change as read: a kind or a status by its name, an amount with its dots. */
const formatChangeValue = (field: string, value: string, t: TFunction<'approval'>): string => {
  if (field === 'kind' && isCashSourceKind(value)) return t(`cashSourceKind.${value}`);
  if (field === 'status' && isCashSourceStatus(value)) return t(`cashSourceStatus.${value}`);
  // FIN-02 4.4 4a: a period reopened goes from "Đã khóa" to "Đang mở".
  if (field === 'status' && isLockStatus(value)) return t(`lockStatus.${value}`);
  // FIN-02 4.3 3c: the issue date of the statements, before and after.
  if (field === 'fsIssuedOn') return formatIsoAsVnDate(value);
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
