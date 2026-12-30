import { useTranslation } from 'react-i18next';

import {
  describeBankAccountLoss,
  findDefaultMove,
  getBankAccountEnding,
  getBankAccountErrorText,
  getNextDefaultBankAccount,
} from '../bank-account-format';
import { isPartnerOutOfDate } from '../partner-error-text';
import {
  usePartnerBankAccountsQuery,
  useUpdatePartnerBankAccountMutation,
} from '../use-partner-bank-accounts';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { IPartnerBankAccount } from '@finny/shared';

interface IDeactivatePartnerBankAccountDialogProps {
  partnerId: string;
  account: IPartnerBankAccount;
  onClose: () => void;
}

const STOP = { isActive: false };

/**
 * "Ngừng dùng" of an account's menu (UC 4.5, step 5): "Ngừng dùng tài khoản Vietcombank, số cuối
 * 7890? Tài khoản sẽ không chọn được trên chứng từ mới", then "Không" and "Ngừng dùng". Of the
 * default account it names the one that becomes the default by itself, and once done the corner of
 * the screen tells where the flag went. The change names the version of the row it was chosen on:
 * once the account was saved since, it is refused (409), and this question can only be closed.
 */
export const DeactivatePartnerBankAccountDialog = ({
  partnerId,
  account,
  onClose,
}: IDeactivatePartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const { data: accounts = [] } = usePartnerBankAccountsQuery(partnerId);
  const stop = useUpdatePartnerBankAccountMutation((stopped, _sent, left) => {
    onClose();
    // The version sent was the one stored: the account had the flag exactly when its row said so.
    const newDefault = account.isDefault ? getNextDefaultBankAccount(left, stopped) : undefined;
    toast.showBankAccountDone('deactivated', stopped, newDefault);
  });

  const handleStop = (): void => {
    const input = { ...STOP, expectedUpdatedAt: account.updatedAt };
    stop.mutate({ partnerId, accountId: account.id, input });
  };

  const move = findDefaultMove(accounts, account.id, STOP);
  const error = stop.isError
    ? {
        title: t('bank.updateFailed'),
        text: getBankAccountErrorText(stop.error, 'change', t, tCommon, move),
      }
    : null;

  return (
    <PartnerConfirmDialog
      cancelLabel={t('detail.confirmNo')}
      confirmLabel={t('bank.deactivate')}
      description={describeBankAccountLoss('deactivate', account, accounts, t)}
      error={error}
      isConfirmDisabled={isPartnerOutOfDate(stop.error)}
      isPending={stop.isPending}
      onCancel={onClose}
      onConfirm={handleStop}
      pendingLabel={t('form.saving')}
      title={t('bank.deactivateTitle', getBankAccountEnding(account))}
    />
  );
};
