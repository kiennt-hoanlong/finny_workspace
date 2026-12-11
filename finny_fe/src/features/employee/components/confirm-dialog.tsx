import { useTranslation } from 'react-i18next';

import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import styles from './employee.module.css';

interface IConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  isDestructive?: boolean;
  isPending: boolean;
  /** The sentence of a refusal, already translated. */
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** A question before a step that cannot be undone (Figma 739:97021). */
export const ConfirmDialog = ({
  isOpen,
  title,
  message,
  confirmLabel,
  isDestructive = false,
  isPending,
  error,
  onConfirm,
  onClose,
}: IConfirmDialogProps) => {
  const { t } = useTranslation('employee');
  return (
    <Dialog className={styles.dialog} onOpenChange={onClose} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <div className={styles.dialogBody}>
        <p className="mindra-text-sm-regular">{message}</p>
        {error ? <Callout title={error} tone="destructive" /> : null}
      </div>
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('action.cancel')}
        </Button>
        <Button
          disabled={isPending}
          onClick={onConfirm}
          type="button"
          variant={isDestructive ? 'destructive' : 'default'}
        >
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
