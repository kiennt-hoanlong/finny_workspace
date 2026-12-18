import { useTranslation } from 'react-i18next';

import { formatSalaryMonth } from '../format';
import { useDeletePayrollImport } from '../use-delete-payroll-import';
import { PayrollConfirmDialog } from './payroll-confirm-dialog';

import type { IPayrollImport } from '@finny/shared';

interface IDeletePayrollImportDialogProps {
  payrollImport: IPayrollImport;
  onClose: () => void;
  onDeleted: () => void;
}

/**
 * "Xóa lần nhập bảng lương 09/2026?" (design 4.16 bước 8, Figma 1476:311166: the warning sign,
 * "Đóng" and the red "Xóa lần nhập"). As the API has it, only an import not posted yet is deleted
 * (L5): the sentence names its drafts.
 */
export const DeletePayrollImportDialog = ({
  payrollImport,
  onClose,
  onDeleted,
}: IDeletePayrollImportDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const { remove, isPending, problem } = useDeletePayrollImport(payrollImport, onDeleted);
  const month = formatSalaryMonth(payrollImport.salaryMonth);

  return (
    <PayrollConfirmDialog
      isWarning
      closeLabel={t('action.delete.close')}
      confirmLabel={t('action.delete.confirm')}
      description={t('action.delete.description', { count: payrollImport.employeeCount })}
      isPending={isPending}
      onClose={onClose}
      onConfirm={remove}
      pendingLabel={t('action.delete.pending')}
      problem={problem}
      title={t('action.delete.title', { month })}
      tone="destructive"
    />
  );
};
