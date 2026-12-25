import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EPolicyValueKind,
  findPolicyChoiceErrors,
  findPolicyDefinition,
  IApiFieldError,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
} from '@finny/shared';
import { fieldError } from '../../common/exceptions/fields-rejected';

/** A choice as a row of `accounting_policy_choices` keeps it. */
export interface IStoredChoice {
  key: EAccountingPolicyKey;
  value: string;
  legalBasis: string;
  regulationId: string | null;
  reason: string | null;
}

/** Lựa chọn 5a, 5c, 5e and issue #26 of one choice, every field at once. */
export const findChoiceErrors = (
  key: EAccountingPolicyKey,
  input: Omit<IStoredChoice, 'key'>,
): IApiFieldError[] =>
  findPolicyChoiceErrors(key, input).map(({ field, code }) => fieldError(field, code));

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
