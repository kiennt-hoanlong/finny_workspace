import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useFocusAfterSend } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { findBalanceRefusal, findLedgerPath } from '../account-balance-text';
import { findCatalogueRefusal, listCatalogueUses } from '../account-catalogue-use-text';
import { useDeactivateAccountMutation, useDeleteAccountMutation } from '../hooks';
import { useAccountErrorText } from '../use-account-error-text';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';

interface IAccountConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  /** Red, for what cannot be undone (QT-93 d). */
  isDestructive?: boolean;
  isPending: boolean;
  /** Why the last try failed (1a with "Xem sổ", 1b, 1c with what uses the account, 2a, 3a): the dialog stays open and says so. */
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
}

/** The common confirm dialog (QT-93 d) of "Ngừng dùng" and "Xóa". */
export const AccountConfirmDialog = ({
  title,
  description,
  confirmLabel,
  isDestructive = false,
  isPending,
  error,
  onConfirm,
  onClose,
}: IAccountConfirmDialogProps) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();
  const ledgerPath = findLedgerPath(findBalanceRefusal(error));
  const uses = listCatalogueUses(findCatalogueRefusal(error), t);
  useFocusAfterSend(isPending);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {error ? (
        <Callout title={errorText(error)} tone="destructive">
          {ledgerPath ? <Link to={ledgerPath}>{t('action.viewLedger')}</Link> : null}
          {uses.length > 0 ? (
            <ul className={styles.uses}>
              {uses.map((use) => (
                <li key={use}>{use}</li>
              ))}
            </ul>
          ) : null}
        </Callout>
      ) : null}
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.no')}
        </Button>
        <Button
          disabled={isPending}
          onClick={onConfirm}
          variant={isDestructive ? 'destructive' : 'default'}
        >
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};

interface IAccountQuestionProps<TResult> {
  account: IAccountView;
  onClose: () => void;
  onDone: (result: TResult) => void;
}

/** "Ngừng dùng". Its request is its own: a question about another account knows none of it. */
export const DeactivateAccountQuestion = ({
  account,
  onClose,
  onDone,
}: IAccountQuestionProps<IAccountView>) => {
  const { t } = useTranslation('account');
  const deactivate = useDeactivateAccountMutation(onDone);
  return (
    <AccountConfirmDialog
      confirmLabel={t('action.deactivate')}
      description={t('dialog.deactivateBody')}
      error={deactivate.error}
      isPending={deactivate.isPending}
      onClose={onClose}
      onConfirm={() => deactivate.mutate(account.id)}
      title={t('dialog.deactivateTitle', { code: account.code })}
    />
  );
};

/** "Xóa", with a request of its own too. */
export const DeleteAccountQuestion = ({
  account,
  onClose,
  onDone,
}: IAccountQuestionProps<void>) => {
  const { t } = useTranslation('account');
  const remove = useDeleteAccountMutation(onDone);
  return (
    <AccountConfirmDialog
      isDestructive
      confirmLabel={t('action.delete')}
      description={t('dialog.deleteBody')}
      error={remove.error}
      isPending={remove.isPending}
      onClose={onClose}
      onConfirm={() => remove.mutate(account.id)}
      title={t('dialog.deleteTitle', { code: account.code })}
    />
  );
};
