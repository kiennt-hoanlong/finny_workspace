import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { formatSalaryMonth } from './format';
import { useDeletePayrollImportMutation } from './hooks';
import { usePayrollImportActionProblem } from './use-payroll-import-action-problem';

import type { IPayrollImport } from '@finny/shared';

/**
 * "Xóa lần nhập" of an import with nothing posted (UC 4.16 5b, QT-82 h): the import, its drafts and
 * its file go. One the server knows nothing of is what was asked for: it is told as deleted. One
 * someone else deleted is told as such (5c).
 */
export const useDeletePayrollImport = (payrollImport: IPayrollImport, onDeleted: () => void) => {
  const { t } = useTranslation('payrollImport');
  const { showToast } = useToast();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const mutation = useDeletePayrollImportMutation();
  const isGone = hasErrorCode(mutation.error, EApiErrorCode.PayrollImportNotFound);
  const problem = usePayrollImportActionProblem(
    'delete',
    isGone ? null : mutation.error,
    payrollImport,
  );

  const finish = (): void => {
    const month = formatSalaryMonth(payrollImport.salaryMonth);
    showToast(t('action.delete.done', { month, company }));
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
