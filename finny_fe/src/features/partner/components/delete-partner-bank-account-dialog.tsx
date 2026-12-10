import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { formatBankAccount, getBankAccountErrorText } from '../bank-account-format';
import { useDeletePartnerBankAccountMutation } from '../use-partner-bank-accounts';
import styles from './partner-bank-account-dialog.module.css';

import type { IPartnerBankAccount } from '@finny/shared';

interface IDeletePartnerBankAccountDialogProps {
  partnerId: string;
  account: IPartnerBankAccount;
  onClose: () => void;
  /** The account is gone: deleted now, or already. */
  onDeleted: () => void;
}

/**
 * "Xóa" of an account's menu (P0-T17-S3): the account goes only once the user confirms, and for
 * good, since the backend keeps no deleted account.
 */
export const DeletePartnerBankAccountDialog = ({
  partnerId,
  account,
  onClose,
  onDeleted,
}: IDeletePartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const deletion = useDeletePartnerBankAccountMutation();

  const handleDelete = (): void => {
    deletion.mutate(
      { partnerId, accountId: account.id },
      {
        onSuccess: onDeleted,
        // Deleted elsewhere, or by a try that ran out of time: what the user asked for is done.
        onError: (error) => {
          if (hasErrorCode(error, EApiErrorCode.NotFound)) onDeleted();
        },
      },
    );
  };

  const description = account.isDefault
    ? t('bank.deleteDefaultDescription')
    : t('bank.deleteDescription');

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('bank.deleteTitle', { account: formatBankAccount(account) })}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {deletion.isError ? (
        <Callout title={t('bank.deleteFailed')} tone="destructive">
          {getBankAccountErrorText(deletion.error, t)}
        </Callout>
      ) : null}
      <DialogFooter className={styles.confirmFooter}>
        <Button onClick={onClose} variant="outline">
          {t('form.cancel')}
        </Button>
        <Button disabled={deletion.isPending} onClick={handleDelete} variant="destructive">
          {deletion.isPending ? t('bank.deleting') : t('bank.delete')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
