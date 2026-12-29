import { useFocusAfterSend } from '@/lib';
import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

interface IFiscalYearConfirmDialogProps {
  /** The question, word for word as the spec writes it. */
  question: string;
  confirmLabel: string;
  cancelLabel: string;
  /** A deed that cannot be undone has its button in red (QT-93 d). */
  isDestructive?: boolean;
  isOpen: boolean;
  isPending?: boolean;
  /** Why the last try failed: the dialog stays open and says so. */
  errorText?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * The common question of FIN-02 (QT-93 d): the deed and what follows, a button that names the
 * deed, and the way out, which leaves everything as it was.
 */
export const FiscalYearConfirmDialog = ({
  question,
  confirmLabel,
  cancelLabel,
  isDestructive = false,
  isOpen,
  isPending = false,
  errorText,
  onConfirm,
  onCancel,
}: IFiscalYearConfirmDialogProps) => {
  useFocusAfterSend(isPending);

  return (
    <Dialog onOpenChange={onCancel} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{question}</DialogTitle>
      </DialogHeader>
      {errorText ? <Callout title={errorText} tone="destructive" /> : null}
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {cancelLabel}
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
