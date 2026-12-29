import { EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';

import { getSampleEntryErrorField } from './sample-entry-error-text';
import { EMPTY_SAMPLE_ENTRY_FORM, toSampleEntryFormValues } from './sample-entry-view';
import { sampleEntryFormSchema } from './schemas';
import { useSampleEntryErrorText } from './use-sample-entry-error-text';

import type { ISampleEntry } from '@finny/shared';

import type { TSampleEntryErrorField } from './sample-entry-error-text';
import type { TSampleEntryFormValues } from './schemas';

/** The form of Bảng 4.11a and 4.11b; "Thêm" starts with the next code filled in (bước 2). */
export const useSampleEntryForm = (entry: ISampleEntry | null, nextCode: string) =>
  useForm<TSampleEntryFormValues>({
    resolver: zodResolver(sampleEntryFormSchema),
    defaultValues: entry
      ? toSampleEntryFormValues(entry)
      : { ...EMPTY_SAMPLE_ENTRY_FORM, code: nextCode },
  });

export type TSampleEntryForm = ReturnType<typeof useSampleEntryForm>;

/** The lines of the form; each keeps its id until it is removed. */
export const useSampleEntryLines = (form: TSampleEntryForm) =>
  useFieldArray({ control: form.control, name: 'lines' });

export type TSampleEntryLines = ReturnType<typeof useSampleEntryLines>;

/**
 * The sentence under a field: its own check, or the refusal of "Lưu" that belongs to it (4a under
 * the code, 4d under the name) while the field holds what was sent. Those of the lines:
 * `useSampleEntryLineErrors`. Others show above the buttons.
 */
export const useSampleEntryFieldErrors = (
  form: TSampleEntryForm,
  saveError: unknown,
  sent: ISentSampleEntry | null,
) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const { errors } = form.formState;
  const [code, name] = useWatch({ control: form.control, name: ['code', 'name'] });
  const values = { code, name };
  const serverField = getSampleEntryErrorField(saveError);
  const errorOf = (field: Exclude<TSampleEntryErrorField, 'lines'>): string | undefined => {
    const message = errors[field]?.message;
    if (message) return t(message);
    const isUnchanged = sent?.[field] === values[field];
    return serverField === field && isUnchanged ? errorText(saveError) : undefined;
  };
  const refusal = saveError && serverField === null ? errorText(saveError) : null;
  return { errorOf, refusal };
};

export type TSampleEntryFieldError = ReturnType<typeof useSampleEntryFieldErrors>['errorOf'];

type TLines = TSampleEntryFormValues['lines'];

type TAccountSide = 'debitAccountId' | 'creditAccountId';

const ACCOUNT_SIDES: readonly TAccountSide[] = ['debitAccountId', 'creditAccountId'];

const composeCellKey = (lineId: string, side: TAccountSide): string => `${lineId}.${side}`;

/** What "Lưu" sent that a refusal may be about. */
export interface ISentSampleEntry {
  code: string;
  name: string;
  /** The accounts sent empty (4c), by the id of their line: its number may change or be reused. */
  emptyAccounts: ReadonlySet<string>;
}

/** Kept apart from the values of the form, whose lines change in place. */
export const composeSentSampleEntry = (
  { code, name, lines }: TSampleEntryFormValues,
  lineIds: readonly string[],
): ISentSampleEntry => ({
  code,
  name,
  emptyAccounts: new Set(
    lineIds.flatMap((id, index) =>
      ACCOUNT_SIDES.filter((side) => lines[index]?.[side] === '').map((side) =>
        composeCellKey(id, side),
      ),
    ),
  ),
});

const isNumberTaken = (lines: TLines, taken: number): boolean =>
  lines.filter(({ lineNo }) => lineNo === taken).length > 1;

/**
 * What is said under "Dòng định khoản", each sentence once: the numbers the form refuses (Bảng
 * 4.11b dòng 1), then 4b, 4c, 4e of the backend while what they are about is still as sent.
 */
export const useSampleEntryLineErrors = (
  form: TSampleEntryForm,
  saveError: unknown,
  sent: ISentSampleEntry | null,
  lineIds: readonly string[],
) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const { errors } = form.formState;
  const lines = useWatch({ control: form.control, name: 'lines' });
  const messages = lines.map((_line, index) => errors.lines?.[index]?.lineNo?.message);

  const isLineNoTaken = hasErrorCode(saveError, EApiErrorCode.SampleEntryLineNoTaken);
  const takenLineNo = isLineNoTaken ? Number(saveError.mentions[0]) : null;
  const isStillTaken = takenLineNo !== null && isNumberTaken(lines, takenLineNo);

  const isAccountRefused = hasErrorCode(saveError, EApiErrorCode.SampleEntryLineAccountMissing);
  const isAccountInvalid = (index: number, side: TAccountSide): boolean =>
    isAccountRefused &&
    lines[index]?.[side] === '' &&
    sent?.emptyAccounts.has(composeCellKey(lineIds[index] ?? '', side)) === true;
  const isAccountMissing = lines.some((_line, index) =>
    ACCOUNT_SIDES.some((side) => isAccountInvalid(index, side)),
  );

  const hasNoLine = hasErrorCode(saveError, EApiErrorCode.SampleEntryNoLines) && lines.length === 0;
  const isHeld = hasNoLine || isAccountMissing || isStillTaken;

  const ownSentences = messages.flatMap((message) => (message ? [t(message)] : []));
  return {
    sentences: [...new Set([...ownSentences, ...(isHeld ? [errorText(saveError)] : [])])],
    isLineNoInvalid: (index: number): boolean =>
      Boolean(messages[index]) || (isStillTaken && lines[index]?.lineNo === takenLineNo),
    isAccountInvalid,
  };
};
