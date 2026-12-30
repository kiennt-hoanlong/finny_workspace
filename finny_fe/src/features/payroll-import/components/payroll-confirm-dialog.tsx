import { useFocusAfterSend, useHoldEscape } from '@/lib';
import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './payroll-confirm-dialog.module.css';
import { PayrollEntryIssues } from './payroll-entry-issues';

import type { ReactNode, SyntheticEvent } from 'react';

import type { IPayrollImportActionProblem } from '../use-payroll-import-action-problem';

interface IPayrollConfirmDialogProps {
  title: string;
  /** What comes of it, one sentence a line. */
  consequences?: string[];
  /** Which import of the month it is, in small print. */
  note?: string;
  /** "Không". */
  closeLabel: string;
  confirmLabel: string;
  /** The confirm button while the request runs, e.g. "Đang ghi sổ…". */
  pendingLabel: string;
  /** Red for what cannot be undone. */
  tone?: 'default' | 'destructive';
  /** The request was sent: it cannot be called back, so the dialog waits for it. */
  isPending: boolean;
  problem: IPayrollImportActionProblem | null;
  /** What the dialog asks for besides the yes, such as the reason of a cancel. */
  children?: ReactNode;
  /** The confirm button, or Enter in a field. */
  onConfirm: (event: SyntheticEvent<HTMLFormElement>) => void;
  /** The close button or Escape: nothing is sent. Never while pending. */
  onClose: () => void;
}

/**
 * The question asked before posting, cancelling or deleting a whole import (design 4.16, Figma
 * 1665:235481, 1665:235673 and 1665:235774: 512px wide, the title, what comes of it, the two
 * buttons at the right). What was refused stays in it above the buttons, with the entries at fault.
 */
export const PayrollConfirmDialog = ({
  title,
  consequences = [],
  note,
  closeLabel,
  confirmLabel,
  pendingLabel,
  tone = 'default',
  isPending,
  problem,
  children,
  onConfirm,
  onClose,
}: IPayrollConfirmDialogProps) => {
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
          <DialogTitle>{title}</DialogTitle>
          {consequences.length > 0 ? (
            <DialogDescription className={styles.consequences}>
              {consequences.map((sentence) => (
                <span key={sentence}>{sentence}</span>
              ))}
            </DialogDescription>
          ) : null}
          {note ? <p className={cn(styles.note, 'mindra-text-xs-regular')}>{note}</p> : null}
        </DialogHeader>
        {children}
        {problem ? (
          <Callout title={problem.text} tone="destructive">
            {problem.issues.length > 0 ? <PayrollEntryIssues issues={problem.issues} /> : null}
          </Callout>
        ) : null}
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
