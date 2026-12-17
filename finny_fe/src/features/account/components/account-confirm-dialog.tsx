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

import { useAccountErrorText } from '../use-account-error-text';

interface IAccountConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  isOpen: boolean;
  isPending: boolean;
  /** Why the last try failed (1b, 2a, 3a): the dialog stays open and says so. */
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
}

/** The common confirm dialog (QT-93 d) of "Ngừng dùng" and "Xóa". */
export const AccountConfirmDialog = ({
  title,
  description,
  confirmLabel,
  isOpen,
  isPending,
  error,
  onConfirm,
  onClose,
}: IAccountConfirmDialogProps) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();

  return (
    <Dialog onOpenChange={onClose} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {error ? <Callout title={errorText(error)} tone="destructive" /> : null}
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm} variant="destructive">
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
