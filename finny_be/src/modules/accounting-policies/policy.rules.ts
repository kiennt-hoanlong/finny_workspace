import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EPolicyValueKind,
  findPolicyDefinition,
  IApiFieldError,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
  POLICY_MONTHS_MAX,
  POLICY_TEXT_MAX_LENGTH,
} from '@finny/shared';

/** A choice as a row of `accounting_policy_choices` keeps it. */
export interface IStoredChoice {
  key: EAccountingPolicyKey;
  value: string;
  legalBasis: string;
  regulationId: string | null;
  reason: string | null;
}

const WHOLE_NUMBER = /^\d+$/;

const fieldError = (field: keyof IStoredChoice, code: EApiErrorCode): IApiFieldError => ({
  field,
  code,
  mentions: [],
});

const isBlank = (value: string | null): boolean => (value ?? '').trim().length === 0;

/**
 * Bảng 4.7b: at most 500 characters. Issue #26: dòng 4 above 0, dòng 5 from 1 to 36, text not
 * empty.
 */
const findValueError = (key: EAccountingPolicyKey, raw: string): EApiErrorCode | null => {
  const value = raw.trim();
  if (value.length > POLICY_TEXT_MAX_LENGTH) {
    return EApiErrorCode.PolicyValueTooLong;
  }
  const { valueKind } = findPolicyDefinition(key);
  if (valueKind === EPolicyValueKind.Text) {
    return value.length === 0 ? EApiErrorCode.FieldRequired : null;
  }
  const number = WHOLE_NUMBER.test(value) ? Number(value) : Number.NaN;
  if (valueKind === EPolicyValueKind.Amount) {
    return number > 0 ? null : EApiErrorCode.PolicyAmountNotPositive;
  }
  return number >= 1 && number <= POLICY_MONTHS_MAX ? null : EApiErrorCode.PolicyMonthsOutOfRange;
};

/**
 * Lựa chọn 5a, 5c, 5e and issue #26, every field at once. A value by law needs neither a
 * regulation nor a reason (QT-35 c, e).
 */
export const findChoiceErrors = (
  key: EAccountingPolicyKey,
  input: Omit<IStoredChoice, 'key'>,
): IApiFieldError[] => {
  const valueError = findValueError(key, input.value);
  if (valueError) {
    return [fieldError('value', valueError)];
  }
  const errors: IApiFieldError[] = [];
  if (isBlank(input.legalBasis)) {
    errors.push(fieldError('legalBasis', EApiErrorCode.PolicyLegalBasisRequired));
  }
  if (!isPolicyValueAtLaw(key, input.value)) {
    if (!input.regulationId) {
      errors.push(fieldError('regulationId', EApiErrorCode.PolicyRegulationRequired));
    }
    if (isBlank(input.reason)) {
      errors.push(fieldError('reason', EApiErrorCode.PolicyReasonRequired));
    }
  }
  return errors;
};

/** A number is kept as its digits, text without the spaces around it. */
export const composeStoredValue = (key: EAccountingPolicyKey, value: string): string =>
  findPolicyDefinition(key).valueKind === EPolicyValueKind.Text
    ? value.trim()
    : String(Number(value.trim()));

/**
 * Lựa chọn bước 3: the values of the previous year, with their basis and regulation, when it was
 * applied; the values by law otherwise. Always the 11 choices in screen order.
 */
export const composeSuggestedChoices = (
  previous: readonly IStoredChoice[] | null,
): IStoredChoice[] =>
  POLICY_DEFINITIONS.map((definition) => {
    const kept = previous?.find((choice) => choice.key === definition.key);
    return (
      kept ?? {
        key: definition.key,
        value: definition.lawValue,
        legalBasis: definition.legalBasis,
        regulationId: null,
        reason: null,
      }
    );
  });

/** Lựa chọn bước 3, 5a: a value off the law needs its regulation before the year applies it. */
export const findApplyRefusal = (choices: readonly IStoredChoice[]): EApiErrorCode | null =>
  choices.some((choice) => !isPolicyValueAtLaw(choice.key, choice.value) && !choice.regulationId)
    ? EApiErrorCode.PolicyRegulationRequired
    : null;

/** QT-36 f: what other modules read, a number for dòng 4 and 5. */
export const toPolicyValue = (key: EAccountingPolicyKey, value: string): string | number =>
  findPolicyDefinition(key).valueKind === EPolicyValueKind.Text ? value : Number(value);
