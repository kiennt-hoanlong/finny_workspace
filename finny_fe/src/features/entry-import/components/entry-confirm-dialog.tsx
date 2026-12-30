import { useFocusAfterSend, useHoldEscape } from '@/lib';
import {
  AlertTriangleIcon,
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './entry-confirm-dialog.module.css';

import type { ReactNode, SyntheticEvent } from 'react';

interface IEntryConfirmDialogProps {
  title: string;
  /** What comes of it, one sentence a line. */
  consequences?: string[];
  /** "Không". */
  closeLabel: string;
  confirmLabel: string;
  /** The confirm button while the request runs, e.g. "Đang ghi sổ…". */
  pendingLabel: string;
  /** Red for what cannot be undone. */
  tone?: 'default' | 'destructive';
  /** The red sign over the title: something goes for good. */
  hasWarningSign?: boolean;
  /** The request was sent: it cannot be called back, so the dialog waits for it. */
  isPending: boolean;
  /** Why it did not go through; the dialog stays open. */
  problemText: string | null;
  /** What the dialog asks for besides the yes, such as the reason of a cancel. */
  children?: ReactNode;
  /** The confirm button, or Enter in a field. */
  onConfirm: (event: SyntheticEvent<HTMLFormElement>) => void;
  /** The close button or Escape: nothing is sent. Never while pending. */
  onClose: () => void;
}

/**
 * The question asked before a whole import is posted, cancelled or deleted (design 4.17, Figma
 * 1665:236281, 1665:236466 and 1680:311179: 512px wide, the title, what comes of it, the two buttons
 * at the right). Why it was refused stays in it, above the buttons.
 */
export const EntryConfirmDialog = ({
  title,
  consequences = [],
  closeLabel,
  confirmLabel,
  pendingLabel,
  tone = 'default',
  hasWarningSign = false,
  isPending,
  problemText,
  children,
  onConfirm,
  onClose,
}: IEntryConfirmDialogProps) => {
  useHoldEscape(isPending);
  useFocusAfterSend(isPending);
  const handleOpenChange = (): void => {
    if (!isPending) onClose();
  };
  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onConfirm(event);
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <form noValidate className={styles.form} onSubmit={handleSubmit}>
        <DialogHeader>
          {hasWarningSign ? <AlertTriangleIcon className={styles.warning} /> : null}
          <DialogTitle>{title}</DialogTitle>
          {consequences.length > 0 ? (
            <DialogDescription className={styles.consequences}>
              {consequences.map((sentence) => (
                <span key={sentence}>{sentence}</span>
              ))}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {children}
        {problemText ? <Callout title={problemText} tone="destructive" /> : null}
        <DialogFooter className={styles.footer}>
          <Button disabled={isPending} onClick={onClose} variant="outline">
            {closeLabel}
          </Button>
          <Button disabled={isPending} type="submit" variant={tone}>
            {isPending ? pendingLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
