import {
  EApiErrorCode,
  getReportLineMethods,
  getReportTerms,
  REPORT_LINE_ACCOUNT_REQUIRED_FIELDS,
  takesContraAccount,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal, hasErrorCode } from '@/lib';

import { getReportLineErrorFields } from './report-line-error-text';
import { toFormValues } from './report-line-view';
import { reportLineAccountFormSchema } from './schemas';
import { useReportLineErrorText } from './use-report-line-error-text';

import type { IReportLineAccount, IReportLineAccountInput } from '@finny/shared';

import type { TReportLineField } from './report-line-error-text';
import type { TAccountRow } from './report-line-view';
import type { IReportLineAccountFormValues } from './schemas';

/** The form of Bảng 4.5, its required fields checked (5c) before anything is sent. */
export const useReportLineForm = (row: IReportLineAccount | null) =>
  useForm<IReportLineAccountFormValues, unknown, IReportLineAccountInput>({
    resolver: zodResolver(reportLineAccountFormSchema),
    defaultValues: toFormValues(row),
  });

export type TReportLineForm = ReturnType<typeof useReportLineForm>;

/** Bảng 4.5, in the order of the form. */
const FIELD_ORDER: readonly TReportLineField[] = [
  'accountId',
  'method',
  'contraAccountId',
  'sign',
  'term',
];

/**
 * Every field marked and the one sentence under the first of them (issue #69 dòng 16), from the
 * check of the form or from the refusal of "Lưu"; a refusal of no field shows above the buttons.
 * A refused field is marked only while it holds what was sent (FIN-01 mục 6 dòng 8).
 */
export const useReportLineFieldErrors = (
  form: TReportLineForm,
  saveError: unknown,
  sentValues: IReportLineAccountFormValues | null,
) => {
  const { t } = useTranslation('reportLine');
  const errorText = useReportLineErrorText();
  const { errors } = form.formState;
  const values = form.watch();
  const refusedFields = getReportLineErrorFields(saveError);
  const isStillRefused = (field: TReportLineField): boolean =>
    refusedFields.includes(field) && sentValues?.[field] === values[field];
  const marked = FIELD_ORDER.filter((field) => errors[field] ?? isStillRefused(field));
  const [first] = marked;
  const refusal = saveError ? errorText(saveError) : null;

  const composeSentence = (): string | null => {
    const message = first ? errors[first]?.message : undefined;
    if (message) return t(message);
    // The refusal names its first empty field, which may have been filled in since.
    const isEmptyRefused = hasErrorCode(saveError, EApiErrorCode.ReportLineAccountFieldRequired);
    const field = REPORT_LINE_ACCOUNT_REQUIRED_FIELDS.find((required) => required === first);
    return isEmptyRefused && field ? t(`error.required.${field}`) : refusal;
  };
  const sentence = composeSentence();

  return {
    isInvalid: (field: TReportLineField): boolean => marked.includes(field),
    errorOf: (field: TReportLineField): string | null => (field === first ? sentence : null),
    refusal: refusedFields.length === 0 ? getStandingRefusal(form.formState, refusal) : null,
  };
};

export type TReportLineFieldErrors = ReturnType<typeof useReportLineFieldErrors>;

/**
 * What the selects offer for the account chosen (QT-26 b, Bảng 4.5 trường 6), and the choices an
 * account or a method just given takes away: they are cleared, not sent.
 */
export const useReportLineChoices = (
  form: TReportLineForm,
  template: Parameters<typeof takesContraAccount>[0],
  accounts: readonly TAccountRow[],
) => {
  const [accountId, method] = useWatch({ control: form.control, name: ['accountId', 'method'] });
  const readOf = (id: string) => {
    const account = accounts.find((row) => row.id === id) ?? null;
    return { account, methods: getReportLineMethods(account), terms: getReportTerms(account) };
  };
  const current = readOf(accountId);
  // As a typed field does: checked again on each change, from the first "Lưu" on.
  const { isSubmitted } = form.formState;
  const changed = { shouldDirty: true, shouldValidate: isSubmitted };

  const setMethod = (next: IReportLineAccountFormValues['method']): void => {
    form.setValue('method', next, changed);
    if (!takesContraAccount(template, next || null)) form.setValue('contraAccountId', '');
  };
  const setAccount = (id: string): void => {
    const { methods, terms } = readOf(id);
    const values = form.getValues();
    form.setValue('accountId', id, changed);
    if (values.method !== '' && !methods.includes(values.method)) setMethod('');
    if (terms.length === 1 || (values.term !== '' && !terms.includes(values.term))) {
      form.setValue('term', terms.length === 1 ? (terms[0] ?? '') : '', changed);
    }
  };

  return {
    ...current,
    hasContraAccount: takesContraAccount(template, method || null),
    setAccount,
    setMethod,
  };
};
