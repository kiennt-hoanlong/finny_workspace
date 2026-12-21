import {
  EPolicyValueKind,
  findControlSettingDefinition,
  findPolicyDefinition,
} from '@finny/shared';

import { formatVnNumber } from '@mindra-ui';

import type { EAccountingPolicyKey, EControlSettingKey } from '@finny/shared';
import type { TFunction } from 'i18next';

/** A choice as the table shows it: "30.000.000 đồng, dùng trên 1 năm", "36 tháng", or the text. */
export const formatPolicyValue = (
  key: EAccountingPolicyKey,
  value: string,
  t: TFunction<'accountingPolicy'>,
): string => {
  const { valueKind } = findPolicyDefinition(key);
  if (valueKind === EPolicyValueKind.Amount) {
    return t('policy.amountValue', { amount: formatVnNumber(Number(value), 0) });
  }
  if (valueKind === EPolicyValueKind.Months) {
    return t('policy.monthsValue', { count: Number(value) });
  }
  return value;
};

/** Dots between groups of three digits: "50.000.000". */
const GROUPED_AMOUNT = /^\d{1,3}(\.\d{3})+$/;

/**
 * Issue #26: an amount typed with dots between thousands is sent as its digits; any other dot
 * ("1.5") is sent as typed, so the backend refuses it (R27).
 */
export const toPolicyInputValue = (key: EAccountingPolicyKey, typed: string): string => {
  const value = typed.trim();
  const isGrouped =
    findPolicyDefinition(key).valueKind === EPolicyValueKind.Amount && GROUPED_AMOUNT.test(value);
  return isGrouped ? value.replace(/\./g, '') : typed;
};

/** The value the edit form opens with: an amount grouped as the table shows it. */
export const toPolicyFormValue = (key: EAccountingPolicyKey, value: string): string =>
  findPolicyDefinition(key).valueKind === EPolicyValueKind.Amount
    ? formatVnNumber(Number(value), 0)
    : value;

/** A setting as the table shows it: "20", "90 ngày sau ngày kết thúc năm", "Bật", "5 ngày". */
export const formatSettingValue = (
  key: EControlSettingKey,
  value: number,
  t: TFunction<'accountingPolicy'>,
): string => {
  if (findControlSettingDefinition(key).isSwitch) {
    return value === 1 ? t('setting.value.on') : t('setting.value.off');
  }
  return t(`setting.value.${key}`, { value });
};
