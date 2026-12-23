import {
  getReportLineMethods,
  getReportTerms,
  REPORT_LINE_ACCOUNT_REQUIRED_FIELDS,
  takesContraAccount,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getReportLineErrorFields } from './report-line-error-text';
import { getAccountChain, toFormValues } from './report-line-view';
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

const REQUIRED_ORDER: readonly TReportLineField[] = REPORT_LINE_ACCOUNT_REQUIRED_FIELDS;

/**
 * Every field marked and the one sentence under the first of them (issue #69 dòng 16), from the
 * check of the form or from the refusal of "Lưu"; a refusal of no field shows above the buttons.
 */
export const useReportLineFieldErrors = (form: TReportLineForm, saveError: unknown) => {
  const { t } = useTranslation('reportLine');
  const errorText = useReportLineErrorText();
  const { errors } = form.formState;
  const emptyFields = REQUIRED_ORDER.filter((field) => errors[field]);
  const refusedFields = saveError ? getReportLineErrorFields(saveError) : [];
  const marked = emptyFields.length > 0 ? emptyFields : refusedFields;
  const [first] = marked;
  const firstMessage = first ? errors[first]?.message : undefined;
  const refusal = saveError ? errorText(saveError) : null;
  const sentence = firstMessage ? t(firstMessage) : refusal;

  return {
    isInvalid: (field: TReportLineField): boolean => marked.includes(field),
    errorOf: (field: TReportLineField): string | null => (field === first ? sentence : null),
    refusal: marked.length === 0 ? refusal : null,
  };
};

export type TReportLineFieldErrors = ReturnType<typeof useReportLineFieldErrors>;

/**
 * What the selects offer for the account chosen (QT-26 b, Bảng 4.5 dòng 6), and the choices an
 * account or a method just given takes away: they are cleared, not sent.
 */
export const useReportLineChoices = (
  form: TReportLineForm,
  template: Parameters<typeof takesContraAccount>[0],
  accounts: readonly TAccountRow[],
) => {
  const [accountId, method] = useWatch({ control: form.control, name: ['accountId', 'method'] });
  const readOf = (id: string) => {
    const chain = getAccountChain(accounts, id);
    return { code: chain[0] ?? null, methods: getReportLineMethods(chain[0] ?? null), chain };
  };
  const current = readOf(accountId);

  const setMethod = (next: IReportLineAccountFormValues['method']): void => {
    form.setValue('method', next, { shouldDirty: true });
    if (!takesContraAccount(template, next || null)) form.setValue('contraAccountId', '');
  };
  const setAccount = (id: string): void => {
    const next = readOf(id);
    const terms = getReportTerms(next.chain);
    const values = form.getValues();
    form.setValue('accountId', id, { shouldDirty: true });
    if (values.method !== '' && !next.methods.includes(values.method)) setMethod('');
    if (terms.length === 1 || (values.term !== '' && !terms.includes(values.term))) {
      form.setValue('term', terms.length === 1 ? (terms[0] ?? '') : '', { shouldDirty: true });
    }
  };

  return {
    accountCode: current.code,
    methods: current.methods,
    terms: getReportTerms(current.chain),
    hasContraAccount: takesContraAccount(template, method || null),
    setAccount,
    setMethod,
  };
};
