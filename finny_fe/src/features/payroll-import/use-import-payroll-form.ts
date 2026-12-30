import { useMemo } from 'react';

import { EPayrollImportStatus } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonth } from '@/features/journal';
import { isSaveLost, useFormLeave } from '@/lib';
import { formatVnNumber, useToast } from '@mindra-ui';

import {
  composeImportPayrollSchema,
  MONTH_OUT_OF_RANGE_TEXT,
  PAYROLL_FILE_MAX_MB,
} from './form-schemas';
import { formatSalaryMonth, parseSalaryMonth } from './format';
import { useCreatePayrollImportMutation } from './hooks';
import { useImportPayrollProblem } from './use-import-payroll-problem';

import type { EPayrollImportAccount, IAccountingCatchUpRange, IPayrollImport } from '@finny/shared';
import type { FocusEvent } from 'react';

import type { TImportPayrollInput, TImportPayrollValues } from './form-schemas';

interface IImportPayrollFormOptions {
  /** The months the company catches up on. */
  catchUp: IAccountingCatchUpRange;
  /** What "Tám ô tài khoản" start with; `null` where the account of a box is out of use. */
  accounts: TImportPayrollValues['accounts'];
  onClose: () => void;
  /** The file was taken in: the import it made. */
  onImported: (payrollImport: IPayrollImport) => void;
}

/**
 * The "Nhập bảng lương" dialog (design 4.16 bước 2 and 3): the month typed, the file chosen and the
 * eight accounts. A month is judged once its box is left with something in it, then on every key
 * while it is wrong, so that a month out of the range is told at the box and "Nhập" stays off. What
 * the backend refuses stays in the dialog, at the box it is about, until one of them changes. What
 * was typed is asked about before it is lost (MSG-CHUNG-37).
 */
export const useImportPayrollForm = ({
  catchUp,
  accounts,
  onClose,
  onImported,
}: IImportPayrollFormOptions) => {
  const { t } = useTranslation('payrollImport');
  const { showToast } = useToast();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const mutation = useCreatePayrollImportMutation();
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

  const { errors, isDirty } = form.formState;
  const leaving = useFormLeave({ isDirty, onClose });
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
    form.setValue('file', chosen, { shouldDirty: true, shouldValidate: true });
  };
  /** "Tải lại": the box is empty again, which is no mistake yet. */
  const clearFile = (): void => {
    mutation.reset();
    form.setValue('file', null, { shouldDirty: true });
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
    // The import opens on its page: nothing is unsaved any more.
    leaving.release();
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
    requestClose: leaving.requestClose,
    leaveQuestion: leaving.question,
    isPending: mutation.isPending,
    isMonthOutOfRange: monthMessage === MONTH_OUT_OF_RANGE_TEXT,
    /** The file did not get through: it is chosen again, never sent again on its own. */
    isLost: isSaveLost(mutation.error),
    monthText: monthMessage ? t(monthMessage, quoted) : problem?.monthText,
    fileText: fileMessage ? t(fileMessage, quoted) : problem?.fileText,
    accountTextOf,
    noticeText: problem?.noticeText,
  };
};
