import { EApprovalRequestKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ApprovalSendDialog, useSendSummary } from '@/features/approval';

import { useFiscalYearErrorText } from '../use-fiscal-year-error-text';

import type { IApprovalSendInput, IFiscalYearDetail } from '@finny/shared';

interface IFiscalYearApprovalSendProps {
  year: number;
  send: (input: IApprovalSendInput) => Promise<IFiscalYearDetail>;
  onSent: (saved: IFiscalYearDetail) => void;
  onCancel: () => void;
}

/**
 * 4.3 ngoại lệ 3c: a filled issue date or statements file changed goes to the CEO through the
 * shared "Gửi Tổng giám đốc xác nhận"; the form of the year has no reason of its own.
 */
export const FiscalYearApprovalSend = ({
  year,
  send,
  onSent,
  onCancel,
}: IFiscalYearApprovalSendProps) => {
  const { t } = useTranslation('fiscalYear');
  const summaryOf = useSendSummary();
  const errorText = useFiscalYearErrorText();

  return (
    <ApprovalSendDialog
      describeError={errorText}
      note={t('issueDate.sendNote')}
      onCancel={onCancel}
      onSent={onSent}
      send={send}
      summary={summaryOf(
        EApprovalRequestKind.FsIssueDateChange,
        t('issueDate.sendLabel', { year }),
      )}
    />
  );
};
