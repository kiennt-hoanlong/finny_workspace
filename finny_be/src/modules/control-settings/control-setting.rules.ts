import { EControlSettingKey, findControlSettingDefinition } from '@finny/shared';

/** Tham số 3a, Lựa chọn của Tổng giám đốc 3a: a whole number within Bảng 4.7d, 4.7e. */
export const isSettingValueAllowed = (key: EControlSettingKey, value: number): boolean => {
  const { min, max } = findControlSettingDefinition(key);
  return Number.isInteger(value) && value >= min && value <= max;
};

/** What a request to the CEO points at: one setting of one company. */
export const composeSettingTargetKey = (companyId: string, key: EControlSettingKey): string =>
  `${companyId}:${key}`;
