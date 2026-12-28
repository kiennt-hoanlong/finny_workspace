import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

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
import { useAccountErrorText } from '../use-account-error-text';

interface IAccountConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  /** Red, for what cannot be undone (QT-93 d). */
  isDestructive?: boolean;
  isOpen: boolean;
  isPending: boolean;
  /** Why the last try failed (1a with "Xem sổ", 1b, 2a, 3a): the dialog stays open and says so. */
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
  isOpen,
  isPending,
  error,
  onConfirm,
  onClose,
}: IAccountConfirmDialogProps) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();
  const ledgerPath = findLedgerPath(findBalanceRefusal(error));

  return (
    <Dialog onOpenChange={onClose} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {error ? (
        <Callout title={errorText(error)} tone="destructive">
          {ledgerPath ? <Link to={ledgerPath}>{t('action.viewLedger')}</Link> : null}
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
