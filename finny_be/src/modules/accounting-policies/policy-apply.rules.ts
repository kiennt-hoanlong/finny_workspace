import {
  EAccountingPolicyKey,
  EApiErrorCode,
  findPolicyChoiceErrors,
  findPolicyDefinition,
  IApiFieldError,
  IApplyPolicyChoiceInput,
  isPolicyValueAtLaw,
  IUpdatePolicyChoiceInput,
} from '@finny/shared';
import { fieldError } from '../../common/exceptions/fields-rejected';
import { composeStoredValue, IStoredChoice } from './policy.rules';

/** What was typed, as a row keeps it. */
export const toStoredChoice = (
  key: EAccountingPolicyKey,
  { value, legalBasis, regulationId, reason }: IUpdatePolicyChoiceInput,
): IStoredChoice => ({
  key,
  value: composeStoredValue(key, value),
  legalBasis: legalBasis.trim(),
  regulationId: regulationId ?? null,
  reason: reason?.trim() || null,
});

const isSameChoice = (a: IStoredChoice, b: IStoredChoice): boolean =>
  a.value === b.value &&
  a.legalBasis === b.legalBasis &&
  a.regulationId === b.regulationId &&
  a.reason === b.reason;

/** The fields of a choice sent with "Áp dụng cho năm", named with the choice they are of. */
const fieldOf = (key: EAccountingPolicyKey, field: string): string => `choices.${key}.${field}`;

export const regulationMissing = (key: EAccountingPolicyKey): IApiFieldError =>
  fieldError(fieldOf(key, 'regulationId'), EApiErrorCode.PolicyRegulationRequired);

export interface IChangedChoice {
  before: IStoredChoice;
  after: IStoredChoice;
}

export interface IApplyPlan {
  /** Every choice as the year will keep it, in screen order. */
  choices: IStoredChoice[];
  /** Those the screen changed from what was suggested: logged and told one by one. */
  changed: IChangedChoice[];
  /** 5a, 5c, 5e, 5f, 5g of every value, all at once. */
  errors: IApiFieldError[];
  /** A choice that never changes was sent with another value. */
  isFixedChanged: boolean;
}

/** Lựa chọn bước 3: the values on the screen in the place of those suggested, and what is wrong. */
export const planApply = (
  suggested: readonly IStoredChoice[],
  sent: readonly IApplyPolicyChoiceInput[],
): IApplyPlan => {
  const sentByKey = new Map(sent.map((choice) => [choice.key, choice]));
  const errors: IApiFieldError[] = [];
  let isFixedChanged = false;
  const changed: IChangedChoice[] = [];
  const choices = suggested.map((before) => {
    const { key } = before;
    const typed = sentByKey.get(key);
    if (typed && findPolicyDefinition(key).isFixed) {
      isFixedChanged ||= !isPolicyValueAtLaw(key, typed.value);
      return before;
    }
    const found = findPolicyChoiceErrors(key, typed ?? before);
    if (found.length > 0) {
      errors.push(...found.map(({ field, code }) => fieldError(fieldOf(key, field), code)));
      return before;
    }
    const after = typed ? toStoredChoice(key, typed) : before;
    if (!isSameChoice(before, after)) {
      changed.push({ before, after });
    }
    return after;
  });
  return { choices, changed, errors, isFixedChanged };
};
