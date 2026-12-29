import { PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import { cancelPayrollImportSchema } from './form-schemas';
import { formatSalaryMonth } from './format';
import { useCancelPayrollImportMutation } from './hooks';
import { usePayrollImportActionProblem } from './use-payroll-import-action-problem';

import type { IPayrollImport } from '@finny/shared';

import type { TCancelPayrollImportValues } from './form-schemas';

/**
 * "Hủy lần nhập" of a posted import (UC 4.16 7a, QT-82 g): every entry still posted is cancelled
 * with the reason given, or none is. A refusal stays in the dialog, entry by entry when entries
 * cannot be cancelled.
 */
export const useCancelPayrollImportForm = (
  payrollImport: IPayrollImport,
  onCancelled: () => void,
) => {
  const { t } = useTranslation('payrollImport');
  const { showToast } = useToast();
  const mutation = useCancelPayrollImportMutation();
  const problem = usePayrollImportActionProblem('cancel', mutation.error);
  const form = useForm<TCancelPayrollImportValues>({
    resolver: zodResolver(cancelPayrollImportSchema),
    defaultValues: { reason: '' },
  });

  const submit = form.handleSubmit(({ reason }) => {
    const { id, version } = payrollImport;
    mutation.mutate(
      { id, version, reason },
      {
        onSuccess: (cancelled) => {
          showToast(t('action.cancel.done', { month: formatSalaryMonth(cancelled.salaryMonth) }));
          onCancelled();
        },
      },
    );
  });

  const reasonMessage = form.formState.errors.reason?.message;
  return {
    reasonInput: form.register('reason'),
    reasonText: reasonMessage
      ? t(reasonMessage, { max: PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH })
      : undefined,
    submit,
    isPending: mutation.isPending,
    problem,
  };
};
