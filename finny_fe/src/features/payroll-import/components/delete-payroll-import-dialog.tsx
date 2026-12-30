import { useTranslation } from 'react-i18next';

import { formatImportFile, formatSalaryMonth } from '../format';
import { useDeletePayrollImport } from '../use-delete-payroll-import';
import { PayrollConfirmDialog } from './payroll-confirm-dialog';

import type { IPayrollImport } from '@finny/shared';

interface IDeletePayrollImportDialogProps {
  payrollImport: IPayrollImport;
  onClose: () => void;
  onDeleted: () => void;
}

/**
 * "Xóa lần nhập lương tháng 07/2025?" (design 4.16, 5b, Figma 1665:235774) of an import with
 * nothing posted: its drafts have no number yet, so they go for good. One with no entry at all has
 * only its file to lose.
 */
export const DeletePayrollImportDialog = ({
  payrollImport,
  onClose,
  onDeleted,
}: IDeletePayrollImportDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const { remove, isPending, problem } = useDeletePayrollImport(payrollImport, onDeleted);
  const consequence =
    payrollImport.entryCount > 0
      ? t('action.delete.description')
      : t('action.delete.descriptionEmpty');

  return (
    <PayrollConfirmDialog
      closeLabel={t('action.delete.close')}
      confirmLabel={t('action.delete.confirm')}
      consequences={[consequence]}
      isPending={isPending}
      note={t('action.fileOf', formatImportFile(payrollImport))}
      onClose={onClose}
      onConfirm={remove}
      pendingLabel={t('action.delete.pending')}
      problem={problem}
      title={t('action.delete.title', { month: formatSalaryMonth(payrollImport.salaryMonth) })}
      tone="destructive"
    />
  );
};
