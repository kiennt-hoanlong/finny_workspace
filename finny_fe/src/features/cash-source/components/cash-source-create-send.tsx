import { EApprovalRequestKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ApprovalSendDialog, useSendSummary } from '@/features/approval';

import { cashSourceSends, useRefreshCashSources } from '../hooks';
import { useCashSourceErrorText } from '../use-cash-source-error-text';

import type { ICashSourceSaved } from '@finny/shared';

import type { ICheckedCashSource } from '../use-cash-source-save';

interface ICashSourceCreateSendProps {
  checked: ICheckedCashSource;
  onCancel: () => void;
  onSent: (saved: ICashSourceSaved) => void;
}

/**
 * The send dialog of a new source (bước 3): its line under the title, and 3f, 3k pointed out.
 * "Gửi" saves it waiting for the CEO; "Không" saves nothing.
 */
export const CashSourceCreateSend = ({ checked, onCancel, onSent }: ICashSourceCreateSendProps) => {
  const { t } = useTranslation('cashSource');
  const summary = useSendSummary();
  const errorText = useCashSourceErrorText();
  const refresh = useRefreshCashSources();

  return (
    <ApprovalSendDialog<ICashSourceSaved>
      describeError={errorText}
      note={t('send.createNote')}
      onCancel={onCancel}
      send={async (approval) => cashSourceSends.create({ ...checked.input, ...approval })}
      summary={summary(EApprovalRequestKind.CashSourceCreate, checked.input.code)}
      warnings={checked.warnings.map((warning) => t(`warning.${warning}`))}
      onSent={(saved) => {
        void refresh().then(() => onSent(saved));
      }}
    />
  );
};
