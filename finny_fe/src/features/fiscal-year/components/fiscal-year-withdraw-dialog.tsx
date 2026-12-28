import { useTranslation } from 'react-i18next';

import {
  ConfirmQuestionDialog,
  findApprovalErrorText,
  useWithdrawApprovalMutation,
} from '@/features/approval';
import { getWriteErrorText } from '@/lib';

import { useRefreshFiscalYears } from '../hooks';

import type { IFiscalYearDetail } from '@finny/shared';

interface IFiscalYearWithdrawDialogProps {
  year: IFiscalYearDetail;
  onClose: () => void;
  onWithdrawn: () => void;
}

/**
 * "Rút đề nghị" of a change of the issue date or the statements (4.3 3c): asked first, then the
 * request is withdrawn and the year keeps its date and file.
 */
export const FiscalYearWithdrawDialog = ({
  year,
  onClose,
  onWithdrawn,
}: IFiscalYearWithdrawDialogProps) => {
  const { t } = useTranslation('fiscalYear');
  const { t: tApproval } = useTranslation('approval');
  const { t: tCommon } = useTranslation('common');
  const refresh = useRefreshFiscalYears();
  const withdraw = useWithdrawApprovalMutation(() => {
    void refresh().then(onWithdrawn);
  });
  const requestId = year.pendingStatementsChange?.requestId;
  const { error } = withdraw;
  const refusal =
    error && (findApprovalErrorText(error, tApproval) ?? getWriteErrorText(error, tCommon));

  return (
    <ConfirmQuestionDialog
      isOpen
      confirmLabel={t('action.withdraw')}
      consequence={t('issueDate.withdrawConsequence')}
      errorText={refusal}
      isPending={withdraw.isPending}
      onCancel={onClose}
      question={t('issueDate.withdrawQuestion', { year: year.year })}
      onConfirm={() => {
        if (requestId) withdraw.mutate(requestId);
      }}
    />
  );
};
