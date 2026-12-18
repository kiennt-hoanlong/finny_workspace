import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { formatSalaryMonth } from './format';
import { useDeletePayrollImportMutation } from './hooks';
import { usePayrollImportActionProblem } from './use-payroll-import-action-problem';

import type { IPayrollImport } from '@finny/shared';

/**
 * "Xóa lần nhập" of a draft (UC 4.16 5b, QT-82 h): the import, its drafts and its file go. An
 * import already gone, deleted elsewhere or by a try that ran out of time, is what was asked for:
 * it is told as deleted.
 */
export const useDeletePayrollImport = (payrollImport: IPayrollImport, onDeleted: () => void) => {
  const { t } = useTranslation('payrollImport');
  const { showToast } = useToast();
  const mutation = useDeletePayrollImportMutation();
  const isGone = hasErrorCode(mutation.error, EApiErrorCode.PayrollImportNotFound);
  const problem = usePayrollImportActionProblem('delete', isGone ? null : mutation.error);

  const finish = (): void => {
    showToast(t('action.delete.done', { month: formatSalaryMonth(payrollImport.salaryMonth) }));
    onDeleted();
  };
  const remove = (): void => {
    const { id, version } = payrollImport;
    mutation.mutate(
      { id, version },
      {
        onSuccess: finish,
        onError: (error) => {
          if (hasErrorCode(error, EApiErrorCode.PayrollImportNotFound)) finish();
        },
      },
    );
  };

  return { remove, isPending: mutation.isPending, problem };
};
