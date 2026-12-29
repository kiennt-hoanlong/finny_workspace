import { useFocusAfterSend, useHoldEscape } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './partner-confirm-dialog.module.css';

/** Why the last try did not go through, shown in the dialog, which stays open. */
export interface IPartnerConfirmDialogError {
  title: string;
  /** Translated reason. */
  text: string;
}

interface IPartnerConfirmDialogProps {
  title: string;
  /** What it does, or what to look at first: a line break starts a line of its own. */
  description?: string;
  /**
   * "Không" on the partner page (UC 4.3, 4.8), "Hủy" for the prompts of the form (QT-22), "Bỏ qua"
   * for the question of QT-22 c.
   */
  cancelLabel: string;
  confirmLabel: string;
  /** The confirm button while the request runs, e.g. "Đang xóa…". */
  pendingLabel: string;
  /** Red for what cannot be undone ("Xóa"); primary otherwise ("Ngừng dùng"). */
  tone?: 'destructive' | 'default';
  /** The request was sent: it cannot be called back, so the dialog waits for it. */
  isPending: boolean;
  /** The confirm button stays off: sending again could only be refused as the last try was. */
  isConfirmDisabled?: boolean;
  error?: IPartnerConfirmDialogError | null;
  onConfirm: () => void;
  /** The cancel button, Escape or a click outside: nothing is sent. Never while pending. */
  onCancel: () => void;
}

/**
 * A question asked before a change of the partner directory: "Xóa DT00125?", "Ngừng dùng …?",
 * "Xóa tên gọi khác …?", the prompts of the duplicate dialog and "Bổ sung thông tin còn thiếu?".
 * The browser's `confirm()` is not used (conventions 4).
 */
export const PartnerConfirmDialog = ({
  title,
  description,
  cancelLabel,
  confirmLabel,
  pendingLabel,
  tone = 'default',
  isPending,
  isConfirmDisabled = false,
  error,
  onConfirm,
  onCancel,
}: IPartnerConfirmDialogProps) => {
  useHoldEscape(isPending);
  useFocusAfterSend(isPending);

  const handleOpenChange = (): void => {
    if (!isPending) onCancel();
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? (
          <DialogDescription className={styles.description}>{description}</DialogDescription>
        ) : null}
      </DialogHeader>
      {error ? (
        <Callout title={error.title} tone="destructive">
          {error.text}
        </Callout>
      ) : null}
      <DialogFooter className={styles.footer}>
        <Button disabled={isPending} onClick={onCancel} variant="outline">
          {cancelLabel}
        </Button>
        <Button disabled={isPending || isConfirmDisabled} onClick={onConfirm} variant={tone}>
          {isPending ? pendingLabel : confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
