import { useTranslation } from 'react-i18next';

import {
  ConfirmQuestionDialog,
  findApprovalErrorText,
  useWithdrawApprovalMutation,
} from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { getWriteErrorText } from '@/lib';

import { getPeriodLabel } from '../fiscal-year-view';
import { useRefreshFiscalYears } from '../hooks';

import type { IAccountingPeriodListItem } from '@finny/shared';

interface IPeriodWithdrawDialogProps {
  period: IAccountingPeriodListItem;
  onClose: () => void;
  onDone: (period: IAccountingPeriodListItem, text: string) => void;
}

/**
 * "Rút đề nghị" of a reopen request (Mở lại 4a; Figma 1475:268456): asked first, then the request
 * is withdrawn and the period stays locked.
 */
export const PeriodWithdrawDialog = ({ period, onClose, onDone }: IPeriodWithdrawDialogProps) => {
  const { t } = useTranslation('fiscalYear');
  const { t: tApproval } = useTranslation('approval');
  const { t: tCommon } = useTranslation('common');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const refresh = useRefreshFiscalYears();
  const label = getPeriodLabel(period.startDate);
  const withdraw = useWithdrawApprovalMutation(() => {
    void refresh().then(() =>
      onDone(period, t('notice.reopenWithdrawn', { period: label, company })),
    );
  });
  const requestId = period.pendingReopen?.requestId;
  const { error } = withdraw;
  const refusal =
    error && (findApprovalErrorText(error, tApproval) ?? getWriteErrorText(error, tCommon));

  return (
    <ConfirmQuestionDialog
      isOpen
      cancelLabel={t('action.no')}
      confirmLabel={t('action.withdraw')}
      consequence={t('periodReopen.withdrawConsequence', { period: label })}
      errorText={refusal}
      isPending={withdraw.isPending}
      onCancel={onClose}
      question={t('periodReopen.withdrawQuestion', { period: label })}
      onConfirm={() => {
        if (requestId) withdraw.mutate(requestId);
      }}
    />
  );
};
