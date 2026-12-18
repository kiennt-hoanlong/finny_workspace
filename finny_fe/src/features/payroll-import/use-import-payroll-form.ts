import { useMemo } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { formatPeriodMonth } from '@/features/journal-book';

import { composeImportPayrollSchema, MONTH_OUT_OF_RANGE_TEXT } from './form-schemas';
import { formatSalaryMonth, parseSalaryMonth } from './format';
import { useCreatePayrollImportMutation } from './hooks';
import { useImportPayrollProblem } from './use-import-payroll-problem';

import type { IAccountingCatchUpRange, IPayrollImport } from '@finny/shared';
import type { FocusEvent } from 'react';

import type { TImportPayrollInput, TImportPayrollValues } from './form-schemas';

interface IImportPayrollFormOptions {
  /** The months the company catches up on. */
  catchUp: IAccountingCatchUpRange;
  /** The file was taken in: the import it made, not posted yet. */
  onImported: (payrollImport: IPayrollImport) => void;
}

/**
 * The "Nhập bảng lương" dialog (design 4.16 bước 2 and 3): the month typed and the file chosen.
 * A month is judged once its box is left with something in it, then on every key while it is
 * wrong, so that a month out of the range is told at the box and "Nhập" stays off (bước 3). What
 * the backend refuses stays in the dialog, at the field it is about, until the month or the file
 * changes.
 */
export const useImportPayrollForm = ({ catchUp, onImported }: IImportPayrollFormOptions) => {
  const { t } = useTranslation('payrollImport');
  const mutation = useCreatePayrollImportMutation();
  const schema = useMemo(() => composeImportPayrollSchema(catchUp), [catchUp]);
  const form = useForm<TImportPayrollValues, unknown, TImportPayrollInput>({
    resolver: zodResolver(schema),
    defaultValues: { month: '', file: null },
  });
  const [typedMonth, file] = useWatch({ control: form.control, name: ['month', 'file'] });
  const problem = useImportPayrollProblem({
    error: mutation.error,
    salaryMonth: mutation.variables?.salaryMonth,
    catchUp,
  });

  const { errors } = form.formState;
  const month = parseSalaryMonth(typedMonth);
  const quoted = {
    month: month ? formatSalaryMonth(month) : '',
    from: formatPeriodMonth(catchUp.from),
    to: formatPeriodMonth(catchUp.to),
  };
  const monthMessage = errors.month?.message;
  const fileMessage = errors.file?.message;
  const monthProblem = problem?.field === 'month' ? problem : null;
  const fileProblem = problem?.field === 'file' ? problem : null;

  const judgeMonth = (): void => {
    void form.trigger('month');
  };
  const monthInput = form.register('month', {
    // A refusal is about the month and the file that were sent: changing either drops it.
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

  const submit = form.handleSubmit((values) => {
    mutation.mutate({ salaryMonth: values.month, file: values.file }, { onSuccess: onImported });
  });

  return {
    monthInput,
    file,
    chooseFile,
    submit,
    isPending: mutation.isPending,
    isMonthOutOfRange: monthMessage === MONTH_OUT_OF_RANGE_TEXT,
    monthText: monthMessage ? t(monthMessage, quoted) : monthProblem?.text,
    takenImportId: monthProblem?.takenImportId ?? null,
    fileText: fileMessage ? t(fileMessage) : fileProblem?.text,
    fileIssues: fileProblem?.issues ?? [],
    /** A refusal about neither field. */
    noticeText: problem?.field === null ? problem.text : undefined,
  };
};
