import { EPolicyValueKind, findPolicyDefinition, isPolicyValueAtLaw } from '@finny/shared';

import { getFieldErrors } from '@/lib';

import type {
  EAccountingPolicyKey,
  EApiErrorCode,
  IAccountingPolicyChoice,
  IApplyPolicyYearInput,
  IRegulationOption,
  IUpdatePolicyChoiceInput,
} from '@finny/shared';

/** The choices changed on the screen since they were suggested, kept until "Áp dụng cho năm". */
export type TPolicyDrafts = ReadonlyMap<EAccountingPolicyKey, IUpdatePolicyChoiceInput>;

export const NO_DRAFTS: TPolicyDrafts = new Map();

const toChoiceInput = (choice: IAccountingPolicyChoice): IUpdatePolicyChoiceInput => ({
  value: choice.value,
  legalBasis: choice.legalBasis,
  regulationId: choice.regulation?.id ?? null,
  reason: choice.reason,
});

const isSameValue = (key: EAccountingPolicyKey, a: string, b: string): boolean =>
  findPolicyDefinition(key).valueKind === EPolicyValueKind.Text
    ? a.trim() === b.trim()
    : Number(a) === Number(b);

const isSameGround = (a: IUpdatePolicyChoiceInput, b: IUpdatePolicyChoiceInput): boolean =>
  a.legalBasis === b.legalBasis && a.regulationId === b.regulationId;

/**
 * "Lưu" of the dialog while the year is not applied. A choice back to what is suggested is no
 * longer a change: all of it, or its value alone taken back with the grounds of the value before
 * left as they were (E75).
 */
export const keepDraft = (
  drafts: TPolicyDrafts,
  suggested: IAccountingPolicyChoice,
  input: IUpdatePolicyChoiceInput,
): TPolicyDrafts => {
  const { key } = suggested;
  const original = toChoiceInput(suggested);
  const before = drafts.get(key);
  const next = new Map(drafts);
  const isValueBack = isSameValue(key, input.value, original.value);
  const isUndone =
    before !== undefined &&
    !isSameValue(key, before.value, original.value) &&
    isSameGround(input, before);
  const isAsSuggested = isSameGround(input, original) && input.reason === original.reason;
  if (isValueBack && (isUndone || isAsSuggested)) {
    next.delete(key);
  } else {
    next.set(key, input);
  }
  return next;
};

/** The choices as the table shows them: what is suggested, with the changes in their place. */
export const composeShownChoices = (
  suggested: readonly IAccountingPolicyChoice[],
  drafts: TPolicyDrafts,
  regulations: readonly IRegulationOption[],
): IAccountingPolicyChoice[] =>
  suggested.map((choice) => {
    const draft = drafts.get(choice.key);
    if (!draft) return choice;
    const regulation = regulations.find(({ id }) => id === draft.regulationId);
    return {
      ...choice,
      value: draft.value,
      legalBasis: draft.legalBasis,
      reason: draft.reason,
      // One deleted since keeps its id: the backend says what to do about it (R45).
      regulation: draft.regulationId
        ? {
            id: draft.regulationId,
            documentNo: regulation?.documentNo ?? '',
            isMissingFile: regulation?.isMissingFile ?? false,
          }
        : null,
      isAtLaw: isPolicyValueAtLaw(choice.key, draft.value),
    };
  });

/** Everything the table shows, so what is saved is what was seen. */
export const composeApplyInput = (
  shown: readonly IAccountingPolicyChoice[],
): IApplyPolicyYearInput => ({
  choices: shown.map((choice) => ({ key: choice.key, ...toChoiceInput(choice) })),
});

/** What the backend refused of one choice of "Áp dụng cho năm" (`choices.<key>.<field>`). */
export const findChoiceRefusals = (error: unknown, key: EAccountingPolicyKey): EApiErrorCode[] =>
  getFieldErrors(error)
    .filter(({ field }) => field.startsWith(`choices.${key}.`))
    .map(({ code }) => code);
