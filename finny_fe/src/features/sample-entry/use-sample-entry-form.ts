import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getSampleEntryErrorField } from './sample-entry-error-text';
import { EMPTY_SAMPLE_ENTRY_FORM, toSampleEntryFormValues } from './sample-entry-view';
import { findTakenLineNos, getLineNoProblem, sampleEntryFormSchema } from './schemas';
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

/** What "Lưu" sent that a refusal may be about. */
export type TSentSampleEntry = Pick<TSampleEntryFormValues, 'code' | 'name'>;

/**
 * The sentence under a field: its own check, or the refusal of "Lưu" that belongs to it (4a under
 * the code, 4d under the name) while the field holds what was sent. Those of the lines:
 * `useSampleEntryLineErrors`. Others show above the buttons.
 */
export const useSampleEntryFieldErrors = (
  form: TSampleEntryForm,
  saveError: unknown,
  sent: TSentSampleEntry | null,
) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const { errors } = form.formState;
  const [code, name] = useWatch({ control: form.control, name: ['code', 'name'] });
  const values = { code, name };
  const serverField = getSampleEntryErrorField(saveError);
  const errorOf = (field: TSampleEntryErrorField): string | undefined => {
    const message = errors[field]?.message;
    if (message) return t(message);
    const isUnchanged = sent?.[field] === values[field];
    return serverField === field && isUnchanged ? errorText(saveError) : undefined;
  };
  const refusal = saveError && serverField === null ? errorText(saveError) : null;
  return { errorOf, refusal };
};

export type TSampleEntryFieldError = ReturnType<typeof useSampleEntryFieldErrors>['errorOf'];

type TAccountSide = 'debitAccountId' | 'creditAccountId';

const ACCOUNT_SIDES: readonly TAccountSide[] = ['debitAccountId', 'creditAccountId'];

/**
 * What is said under "Dòng định khoản" (Figma 1476:326567) from the first "Lưu" on, each sentence
 * once: the numbers (Bảng 4.11b dòng 1, 4e), no line (4b), the empty accounts of
 * `checkedLineIds`, the lines the last "Lưu" found (4c): a line added since is not marked. Read
 * from the values, as a change of one line may settle another.
 */
export const useSampleEntryLineErrors = (
  form: TSampleEntryForm,
  checkedLineIds: ReadonlySet<string>,
  lineIds: readonly string[],
) => {
  const { t } = useTranslation('sampleEntry');
  const { isSubmitted } = form.formState;
  const lines = useWatch({ control: form.control, name: 'lines' });
  const problems = isSubmitted ? lines.map(({ lineNo }) => getLineNoProblem(lineNo)) : [];
  const takenLineNos = isSubmitted ? findTakenLineNos(lines) : [];

  const isAccountInvalid = (index: number, side: TAccountSide): boolean =>
    lines[index]?.[side] === '' && checkedLineIds.has(lineIds[index] ?? '');
  const isAccountMissing = lines.some((_line, index) =>
    ACCOUNT_SIDES.some((side) => isAccountInvalid(index, side)),
  );

  const sentences = [
    ...new Set(problems.flatMap((problem) => (problem ? [t(problem)] : []))),
    ...takenLineNos.map((lineNo) => t('error.SAMPLE_ENTRY_LINE_NO_TAKEN', { lineNo })),
    ...(isSubmitted && lines.length === 0 ? [t('error.SAMPLE_ENTRY_NO_LINES')] : []),
    ...(isAccountMissing ? [t('error.SAMPLE_ENTRY_LINE_ACCOUNT_MISSING')] : []),
  ];
  return {
    sentences,
    isLineNoInvalid: (index: number): boolean =>
      Boolean(problems[index]) || takenLineNos.includes(lines[index]?.lineNo ?? NaN),
    isAccountInvalid,
  };
};
