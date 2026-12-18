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

import { useHoldEscape } from '../use-hold-escape';
import styles from './payroll-confirm-dialog.module.css';
import { PayrollEntryIssues } from './payroll-entry-issues';

import type { ReactNode, SyntheticEvent } from 'react';

import type { IPayrollImportActionProblem } from '../use-payroll-import-action-problem';

interface IPayrollConfirmDialogProps {
  title: string;
  description: string;
  /** "Hủy" before posting (design 4.16 bước 5), "Đóng" before cancelling or deleting (bước 7, 8). */
  closeLabel: string;
  confirmLabel: string;
  /** The confirm button while the request runs, e.g. "Đang ghi sổ…". */
  pendingLabel: string;
  /** Red, with the warning sign of bước 8, for what cannot be undone. */
  tone?: 'default' | 'destructive';
  /** The warning sign of design 4.16 bước 8 above the title. */
  isWarning?: boolean;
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
 * The question asked before posting, cancelling or deleting a whole import (design 4.16 bước 5, 7
 * and 8: 512px wide, the title, one sentence, the two buttons at the right). What was refused
 * stays in it above the buttons, with the entries at fault.
 */
export const PayrollConfirmDialog = ({
  title,
  description,
  closeLabel,
  confirmLabel,
  pendingLabel,
  tone = 'default',
  isWarning = false,
  isPending,
  problem,
  children,
  onConfirm,
  onClose,
}: IPayrollConfirmDialogProps) => {
  useHoldEscape(isPending);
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
          {isWarning ? <AlertTriangleIcon className={styles.warning} /> : null}
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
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
