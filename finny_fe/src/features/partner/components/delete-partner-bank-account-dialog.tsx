import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';

import {
  getBankAccountEnding,
  getBankAccountErrorText,
  getNextDefaultBankAccount,
  handsDefaultOn,
} from '../bank-account-format';
import {
  useDeletePartnerBankAccountMutation,
  usePartnerBankAccountsQuery,
} from '../use-partner-bank-accounts';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { IPartnerBankAccount } from '@finny/shared';
import type { TFunction } from 'i18next';

interface IDeletePartnerBankAccountDialogProps {
  partnerId: string;
  account: IPartnerBankAccount;
  onClose: () => void;
  /** The account is gone: deleted now, or already. */
  onDeleted: () => void;
}

/**
 * What deleting does besides: the default account hands its flag to the active account added
 * first, named as the question names an account, or leaves the partner without one (QT-07 c, d).
 * `accounts` is the list behind the dialog.
 */
const getDeleteDescription = (
  account: IPartnerBankAccount,
  accounts: IPartnerBankAccount[],
  t: TFunction<'partner'>,
): string => {
  // The list may have moved the flag since the menu was opened.
  const current = accounts.find((other) => other.id === account.id) ?? account;
  if (!current.isDefault) return t('bank.deleteDescription');
  const next = getNextDefaultBankAccount(accounts, current);
  return next
    ? t('bank.deleteDefaultMoves', getBankAccountEnding(next))
    : t('bank.deleteLastDefault');
};

/**
 * "Xóa" of an account's menu (UC 4.5, step 6): "Xóa tài khoản Vietcombank, số cuối 7890? Việc này
 * không hoàn tác được", then "Không" and a red "Xóa". The account goes only once the user confirms,
 * and for good, since the backend keeps no deleted account. Once sent, the deletion cannot be
 * called back, so the dialog waits for it, as the question of deleting a partner does.
 */
export const DeletePartnerBankAccountDialog = ({
  partnerId,
  account,
  onClose,
  onDeleted,
}: IDeletePartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const deletion = useDeletePartnerBankAccountMutation(() => {
    onDeleted();
    toast.showBankAccountDone('deleted', account);
  });
  const accounts = usePartnerBankAccountsQuery(partnerId);

  const handleDelete = (): void => {
    deletion.mutate(
      { partnerId, accountId: account.id },
      {
        // There is no such account: nothing is left to delete.
        onError: (error) => {
          if (hasErrorCode(error, EApiErrorCode.NotFound)) onDeleted();
        },
      },
    );
  };

  const move = handsDefaultOn(accounts.data ?? [], account.id) ? 'delete' : undefined;
  const error = deletion.isError
    ? {
        title: t('bank.deleteFailed'),
        text: getBankAccountErrorText(deletion.error, 'change', t, tCommon, move),
      }
    : null;

  return (
    <PartnerConfirmDialog
      cancelLabel={t('detail.confirmNo')}
      confirmLabel={t('bank.delete')}
      description={getDeleteDescription(account, accounts.data ?? [], t)}
      error={error}
      isPending={deletion.isPending}
      onCancel={onClose}
      onConfirm={handleDelete}
      pendingLabel={t('bank.deleting')}
      title={t('bank.deleteTitle', getBankAccountEnding(account))}
      tone="destructive"
    />
  );
};
