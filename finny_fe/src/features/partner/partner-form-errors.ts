import { normalizePartnerCode } from '@finny/shared';

import { partnerFormSchema } from './schemas';

import type { FieldErrors } from 'react-hook-form';

import type { TPartnerFormValues } from './schemas';

export type TPartnerFormField = keyof TPartnerFormValues;
type TPartnerFormErrors = FieldErrors<TPartnerFormValues>;

/** What a place of the form shows of its boxes: every wrong one is marked, one says why. */
export interface IPartnerFieldState {
  isInvalid: boolean;
  /** Translated message, at the box `findMessageField` picks only. */
  error?: string;
}

/** Shown at the code box, by the check asked on "Lưu" and by a save the backend refused. */
export const CODE_TAKEN = 'partner:form.error.codeTaken';

/**
 * The boxes by their row in table 4.2: of several wrong ones, the first says why. A record, so a box
 * added to the form takes its row here too.
 */
const TABLE_ROWS: Record<TPartnerFormField, number> = {
  code: 1,
  name: 2,
  shortName: 3,
  kind: 4,
  isForeign: 5,
  taxCode: 6,
  isCustomer: 7,
  isSupplier: 8,
  isInternal: 9,
  internalCompanyId: 10,
  savedInternalCompany: 10,
  address: 11,
  email: 12,
  phone: 13,
  contactName: 14,
  receivableCreditDays: 15,
  payableCreditDays: 15,
  identityNo: 16,
  reason: 17,
  groups: 18,
  note: 19,
};

/**
 * The checks of UC 4.2 step 5 the form makes, in their order: 5a goes before 5b, and so on. S3a is
 * the one of an edit, after them.
 */
type TCheckStep = '5a' | '5b' | '5c' | '5d' | 'S3a';

/**
 * What each message tells: a required box left empty, no role, a code too long or taken, no reason
 * for an edit that needs one.
 */
const CHECK_STEPS: Partial<Record<string, TCheckStep>> = {
  'partner:form.error.nameRequired': '5a',
  'partner:form.error.taxCodeRequired': '5a',
  'partner:form.error.internalCompanyRequired': '5a',
  'partner:form.error.roleRequired': '5b',
  'partner:form.error.codeTooLong': '5c',
  [CODE_TAKEN]: '5c',
  'partner:reason.required': 'S3a',
};

/** Any other message is about a value in the wrong form. */
const stepOf = (message = ''): TCheckStep => CHECK_STEPS[message] ?? '5d';

/** The wrong boxes with the step each fails, the one to tell about first. */
const listWrongFields = (
  errors: TPartnerFormErrors,
): { field: TPartnerFormField; step: TCheckStep }[] =>
  (Object.keys(TABLE_ROWS) as TPartnerFormField[])
    .filter((field) => errors[field])
    .map((field) => ({ field, step: stepOf(errors[field]?.message) }))
    .toSorted(
      (one, other) =>
        one.step.localeCompare(other.step) || TABLE_ROWS[one.field] - TABLE_ROWS[other.field],
    );

/**
 * The box whose message is shown: one "Lưu" tells one thing (BA-Q-085), and the other wrong boxes
 * are only marked.
 */
export const findMessageField = (errors: TPartnerFormErrors): TPartnerFormField | undefined =>
  listWrongFields(errors)[0]?.field;

/** UC 4.2 step 5: the checks stop at the first step that finds an error; the later ones are not made. */
export const keepFirstStep = (errors: TPartnerFormErrors): TPartnerFormErrors => {
  const wrong = listWrongFields(errors);
  return Object.fromEntries(
    wrong.filter(({ step }) => step === wrong[0]?.step).map(({ field }) => [field, errors[field]]),
  );
};

/**
 * The code to ask the backend about on "Lưu" of a new partner (5c), in its stored form. `null` when
 * the checks do not come to that: no code is typed, it is wrong as typed, or 5a or 5b fails.
 */
export const getCodeToCheck = (values: TPartnerFormValues): string | null => {
  const issues = partnerFormSchema.safeParse(values).error?.issues ?? [];
  const isSettled = issues.some(
    ({ path: [field], message }) => field === 'code' || stepOf(message) < '5c',
  );
  return isSettled ? null : normalizePartnerCode(values.code) || null;
};
