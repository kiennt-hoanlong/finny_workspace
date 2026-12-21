import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import { formatSalaryMonth } from './format';
import { usePostPayrollImportMutation } from './hooks';
import { usePayrollImportActionProblem } from './use-payroll-import-action-problem';

import type { IPayrollImport } from '@finny/shared';

/**
 * "Ghi sổ" of the dialog (UC 4.16 bước 6 and 7): every entry of the import, or none. Once posted,
 * the toast of design 4.16 bước 6 names the import and, as the UC asks, the numbers it was given
 * (L9). A refusal stays in the dialog, entry by entry when entries are at fault (5a).
 */
export const usePostPayrollImport = (payrollImport: IPayrollImport, onPosted: () => void) => {
  const { t } = useTranslation('payrollImport');
  const { showToast } = useToast();
  const mutation = usePostPayrollImportMutation();
  const problem = usePayrollImportActionProblem('post', mutation.error);

  const post = (): void => {
    const { id, version } = payrollImport;
    mutation.mutate(
      { id, version },
      {
        onSuccess: ({ payrollImport: posted, entryNumbers: { first, last } }) => {
          const month = formatSalaryMonth(posted.salaryMonth);
          showToast(
            first === last
              ? t('action.post.doneSingle', { month, number: first })
              : t('action.post.done', { month, count: posted.employeeCount, first, last }),
          );
          onPosted();
        },
      },
    );
  };

  return { post, isPending: mutation.isPending, problem };
};
