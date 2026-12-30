import { useMemo } from 'react';

import { EPayrollImportStatus } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonth } from '@/features/journal';
import { isSaveLost } from '@/lib';
import { formatVnNumber, useToast } from '@mindra-ui';

import {
  composeImportPayrollSchema,
  MONTH_OUT_OF_RANGE_TEXT,
  PAYROLL_FILE_MAX_MB,
} from './form-schemas';
import { formatSalaryMonth, parseSalaryMonth } from './format';
import { useImportPayrollProblem } from './use-import-payroll-problem';

import type { EPayrollImportAccount, IAccountingCatchUpRange, IPayrollImport } from '@finny/shared';
import type { FocusEvent } from 'react';

import type { TImportPayrollInput, TImportPayrollValues } from './form-schemas';
import type { useCreatePayrollImportMutation } from './hooks';

export interface IImportPayrollFormOptions {
  /** The months the company catches up on. */
  catchUp: IAccountingCatchUpRange;
  /** What "Tám ô tài khoản" start with; `null` where the account of a box is out of use. */
  accounts: TImportPayrollValues['accounts'];
  /** Of the dialog, which nothing closes while the file is sent. */
  mutation: ReturnType<typeof useCreatePayrollImportMutation>;
  /** The file was taken in: the import it made. */
  onImported: (payrollImport: IPayrollImport) => void;
}

/**
 * The "Nhập bảng lương" dialog (design 4.16 bước 2 and 3): the month typed, the file chosen and the
 * eight accounts. A month is judged once its box is left with something in it, then on every key
 * while it is wrong, so that a month out of the range is told at the box and "Nhập" stays off. What
 * the backend refuses stays in the dialog, at the box it is about, until one of them changes.
 */
export const useImportPayrollForm = ({
  catchUp,
  accounts,
  mutation,
  onImported,
}: IImportPayrollFormOptions) => {
  const { t } = useTranslation('payrollImport');
  const { showToast } = useToast();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const schema = useMemo(() => composeImportPayrollSchema(catchUp), [catchUp]);
  const form = useForm<TImportPayrollValues, unknown, TImportPayrollInput>({
    resolver: zodResolver(schema),
    defaultValues: { month: '', file: null, accounts },
  });
  const [typedMonth, file] = useWatch({ control: form.control, name: ['month', 'file'] });
  const problem = useImportPayrollProblem({
    error: mutation.error,
    upload: mutation.variables,
    catchUp,
  });

  const { errors } = form.formState;
  const month = parseSalaryMonth(typedMonth);
  const monthMessage = errors.month?.message;
  const fileMessage = errors.file?.message;
  const quoted = {
    month: month ? formatSalaryMonth(month) : '',
    from: formatMonth(catchUp.from),
    to: formatMonth(catchUp.to),
    name: file?.name ?? '',
    size: PAYROLL_FILE_MAX_MB,
  };

  const judgeMonth = (): void => {
    void form.trigger('month');
  };
  const monthInput = form.register('month', {
    // A refusal is about everything that was sent: changing any of it drops it.
    onChange: () => {
      mutation.reset();
      if (monthMessage) judgeMonth();
    },
    // An empty box is asked for on "Nhập" only: leaving it to get the template is no mistake.
    onBlur: (event: FocusEvent<HTMLInputElement>) => {
      if (event.target.value.trim() !== '') judgeMonth();
    },
  });

  const chooseFile = (chosen: File | null): void => {
    mutation.reset();
    form.setValue('file', chosen, { shouldValidate: true });
  };
  /** "Tải lại": the box is empty again, which is no mistake yet. */
  const clearFile = (): void => {
    mutation.reset();
    form.setValue('file', null);
  };

  const accountTextOf = (field: EPayrollImportAccount): string | undefined => {
    const message = errors.accounts?.[field]?.message;
    return message
      ? t(message, { account: t(`dialog.account.label.${field}`) })
      : problem?.accountTexts?.[field];
  };

  const finish = (payrollImport: IPayrollImport): void => {
    const { status, draftCount, salaryMonth } = payrollImport;
    // 3a: with every employee left out, the page of the import says so instead. One sent again may
    // have been posted since.
    if (status === EPayrollImportStatus.Draft && draftCount > 0) {
      const done = t('dialog.imported', {
        count: draftCount,
        total: formatVnNumber(draftCount, 0),
        month: formatSalaryMonth(salaryMonth),
        company,
      });
      showToast(done, 'success', t('dialog.importedHint'));
    }
    onImported(payrollImport);
  };

  const submit = form.handleSubmit((values) => {
    const upload = { salaryMonth: values.month, file: values.file, accounts: values.accounts };
    mutation.mutate(upload, { onSuccess: finish });
  });

  return {
    control: form.control,
    monthInput,
    file,
    chooseFile,
    clearFile,
    dropRefusal: mutation.reset,
    submit,
    isPending: mutation.isPending,
    isMonthOutOfRange: monthMessage === MONTH_OUT_OF_RANGE_TEXT,
    /** The file did not get through: it is chosen again, never sent again on its own. */
    isLost: isSaveLost(mutation.error),
    monthText: monthMessage ? t(monthMessage, quoted) : problem?.monthText,
    takenImportId: monthMessage ? null : (problem?.takenImportId ?? null),
    fileText: fileMessage ? t(fileMessage, quoted) : problem?.fileText,
    accountTextOf,
    noticeText: problem?.noticeText,
  };
};
