import { useTranslation } from 'react-i18next';

import { formatSalaryMonth } from '../format';
import { usePostPayrollImport } from '../use-post-payroll-import';
import { PayrollConfirmDialog } from './payroll-confirm-dialog';

import type { IPayrollImport } from '@finny/shared';

interface IPostPayrollImportDialogProps {
  payrollImport: IPayrollImport;
  onClose: () => void;
  /** Every entry was posted. */
  onPosted: () => void;
}

/**
 * "Ghi sổ lần nhập bảng lương 09/2026?" (design 4.16 bước 5, Figma 1476:310390): how many employees
 * go into which period and, when some were left out, that they are not posted. Posting a large
 * import takes a few seconds; the dialog says so on its button and waits.
 */
export const PostPayrollImportDialog = ({
  payrollImport,
  onClose,
  onPosted,
}: IPostPayrollImportDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const { post, isPending, problem } = usePostPayrollImport(payrollImport, onPosted);
  const month = formatSalaryMonth(payrollImport.salaryMonth);
  const quoted = { month, count: payrollImport.employeeCount };
  const description =
    payrollImport.skippedCount > 0
      ? t('action.post.descriptionWithSkipped', {
          ...quoted,
          skipped: payrollImport.skippedCount,
        })
      : t('action.post.description', quoted);

  return (
    <PayrollConfirmDialog
      closeLabel={t('action.post.close')}
      confirmLabel={t('action.post.confirm')}
      description={description}
      isPending={isPending}
      onClose={onClose}
      onConfirm={post}
      pendingLabel={t('action.post.pending')}
      problem={problem}
      title={t('action.post.title', { month })}
    />
  );
};
