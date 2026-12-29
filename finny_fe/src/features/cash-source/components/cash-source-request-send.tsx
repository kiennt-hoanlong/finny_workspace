import { EApprovalRequestKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ApprovalSendDialog, useSendSummary } from '@/features/approval';

import { cashSourceSends, useRefreshCashSources } from '../hooks';
import { useCashSourceErrorText } from '../use-cash-source-error-text';

import type { IApprovalSendInput, ICashSource, ICashSourceSaved } from '@finny/shared';

/** A change of an existing source that waits for the CEO (luồng sửa bước 2, 3). */
export type TCashSourceRequestKind =
  | typeof EApprovalRequestKind.CashSourceCustodianChange
  | typeof EApprovalRequestKind.CashSourceDeactivate
  | typeof EApprovalRequestKind.CashSourceReactivate;

interface ICashSourceRequestSendProps {
  source: ICashSource;
  kind: TCashSourceRequestKind;
  /** The new custodian, for a change of custodian. */
  custodianUserId?: string;
  onCancel: () => void;
  onSent: (saved: ICashSourceSaved) => void;
}

const sendOf = (
  kind: TCashSourceRequestKind,
  { id, updatedAt: expectedUpdatedAt }: ICashSource,
  custodianUserId: string,
): ((input: IApprovalSendInput) => Promise<ICashSourceSaved>) => {
  if (kind === EApprovalRequestKind.CashSourceCustodianChange) {
    return async (input) =>
      cashSourceSends.custodian({ id, input: { ...input, custodianUserId, expectedUpdatedAt } });
  }
  if (kind === EApprovalRequestKind.CashSourceDeactivate) {
    return async (input) =>
      cashSourceSends.deactivate({ id, input: { ...input, expectedUpdatedAt } });
  }
  return async (input) =>
    cashSourceSends.reactivate({ id, input: { ...input, expectedUpdatedAt } });
};

/**
 * The send dialog of a new custodian, a stop or a restart, in the place of their own question
 * (QT-93 d): "Gửi" makes the request; the source keeps its state until the CEO decides.
 */
export const CashSourceRequestSend = ({
  source,
  kind,
  custodianUserId = '',
  onCancel,
  onSent,
}: ICashSourceRequestSendProps) => {
  const { t } = useTranslation('cashSource');
  const summary = useSendSummary();
  const errorText = useCashSourceErrorText();
  const refresh = useRefreshCashSources();

  return (
    <ApprovalSendDialog<ICashSourceSaved>
      describeError={errorText}
      note={t(`send.note.${kind}`)}
      onCancel={onCancel}
      send={sendOf(kind, source, custodianUserId)}
      summary={summary(kind, source.code)}
      onSent={(saved) => {
        void refresh().then(() => onSent(saved));
      }}
    />
  );
};
