import { useTranslation } from 'react-i18next';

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
}

/** "Xóa" of an account's menu (P0-T17-S3): the account goes only once the user confirms. */
export const DeletePartnerBankAccountDialog = ({
  partnerId,
  account,
  onClose,
}: IDeletePartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const deletion = useDeletePartnerBankAccountMutation();

  const handleDelete = (): void => {
    deletion.mutate({ partnerId, accountId: account.id }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('bank.deleteTitle', { account: formatBankAccount(account) })}</DialogTitle>
        <DialogDescription>{t('bank.deleteDescription')}</DialogDescription>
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
