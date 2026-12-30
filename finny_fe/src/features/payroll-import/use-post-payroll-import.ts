import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { usePostPayrollImportMutation } from './hooks';
import { readPayrollImportEntryIssues } from './issues';
import { composePostedText } from './posted-text';
import { usePayrollImportActionProblem } from './use-payroll-import-action-problem';

import type { IPayrollImport } from '@finny/shared';

import type { IPayrollPostOutcome } from './types';

interface IPostPayrollImportOptions {
  /** Every draft was posted: the toast has said so. */
  onPosted: () => void;
  /** Drafts are left (5a): their page lists what keeps each. */
  onHeld: (outcome: IPayrollPostOutcome) => void;
}

/**
 * "Ghi sổ" of the dialog (UC 4.16 bước 6 and 7): each draft that can be posted. Once none is left,
 * the toast of design 4.16 bước 7 names the import and the numbers it was given. A refusal of the
 * whole import stays in the dialog.
 */
export const usePostPayrollImport = (
  payrollImport: IPayrollImport,
  { onPosted, onHeld }: IPostPayrollImportOptions,
) => {
  const { t } = useTranslation('payrollImport');
  const { showToast } = useToast();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const mutation = usePostPayrollImportMutation();
  const isHeld = hasErrorCode(mutation.error, EApiErrorCode.PayrollImportPostBlocked);
  const problem = usePayrollImportActionProblem(
    'post',
    isHeld ? null : mutation.error,
    payrollImport,
  );

  const post = (): void => {
    const { id, version } = payrollImport;
    mutation.mutate(
      { id, version },
      {
        onSuccess: (posted) => {
          if (posted.payrollImport.draftCount > 0) {
            onHeld({ posted, issues: posted.issues });
            return;
          }
          const { title, numbers } = composePostedText(t, posted, company);
          showToast(title, 'success', numbers);
          onPosted();
        },
        onError: (error) => {
          if (hasErrorCode(error, EApiErrorCode.PayrollImportPostBlocked)) {
            onHeld({ posted: null, issues: readPayrollImportEntryIssues(error) });
          }
        },
      },
    );
  };

  return { post, isPending: mutation.isPending, problem };
};
