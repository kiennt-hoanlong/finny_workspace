import { useTranslation } from 'react-i18next';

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

interface IConfirmQuestionDialogProps {
  /** The question, word for word as the spec writes it: "Xóa loại tiền USD?". */
  question: string;
  /** What follows, under the question. */
  consequence?: string;
  /** Names the deed: "Ngừng dùng", "Xóa", "Xác nhận", "Rút yêu cầu". */
  confirmLabel: string;
  /** The way out; "Không" unless the question is about leaving typed data ("Ở lại"). */
  cancelLabel?: string;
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
 * The common question of FIN-02 QT-93 d and FIN-21 4.9: the deed and what follows, "Không", and a
 * button that names the deed. "Không" and Esc leave everything as it was.
 */
export const ConfirmQuestionDialog = ({
  question,
  consequence,
  confirmLabel,
  cancelLabel,
  isDestructive = false,
  isOpen,
  isPending = false,
  errorText,
  onConfirm,
  onCancel,
}: IConfirmQuestionDialogProps) => {
  const { t } = useTranslation('approval');
  useFocusAfterSend(isPending);

  return (
    <Dialog onOpenChange={onCancel} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{question}</DialogTitle>
        {consequence ? <DialogDescription>{consequence}</DialogDescription> : null}
      </DialogHeader>
      {errorText ? <Callout title={errorText} tone="destructive" /> : null}
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {cancelLabel ?? t('action.no')}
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
