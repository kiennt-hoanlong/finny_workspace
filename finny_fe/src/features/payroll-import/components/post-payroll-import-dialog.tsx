import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatVnNumber } from '@mindra-ui';

import { formatSalaryMonth } from '../format';
import { usePostPayrollImport } from '../use-post-payroll-import';
import { PayrollConfirmDialog } from './payroll-confirm-dialog';

import type { IPayrollImport } from '@finny/shared';

import type { IPayrollPostOutcome } from '../types';

interface IPostPayrollImportDialogProps {
  payrollImport: IPayrollImport;
  onClose: () => void;
  /** Every draft was posted. */
  onPosted: () => void;
  /** Drafts are left: what the page is to tell. */
  onHeld: (outcome: IPayrollPostOutcome) => void;
}

/**
 * "Ghi sổ 3 bút toán lương tháng 07/2025 của Mindra?" (design 4.16 bước 5, Figma 1665:235481): the
 * drafts the import still has. Posting a large import takes a few seconds; the dialog says so on
 * its button and waits.
 */
export const PostPayrollImportDialog = ({
  payrollImport,
  onClose,
  onPosted,
  onHeld,
}: IPostPayrollImportDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const [askedCount] = useState(payrollImport.draftCount);
  const { post, isPending, problem } = usePostPayrollImport(payrollImport, { onPosted, onHeld });
  // Someone else posted them all in the meantime: the refusal says so, under the question asked.
  const count = payrollImport.draftCount > 0 ? payrollImport.draftCount : askedCount;

  return (
    <PayrollConfirmDialog
      closeLabel={t('action.post.close')}
      confirmLabel={t('action.post.confirm')}
      isPending={isPending}
      onClose={onClose}
      onConfirm={post}
      pendingLabel={t('action.post.pending')}
      problem={problem}
      title={t('action.post.title', {
        count,
        total: formatVnNumber(count, 0),
        month: formatSalaryMonth(payrollImport.salaryMonth),
        company,
      })}
    />
  );
};
