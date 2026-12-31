import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './notice.module.css';

interface IResendQuestionDialogProps {
  isOpen: boolean;
  /** "Gửi lại thông báo này?" or "Gửi lại <n> thông báo?". */
  question: string;
  /** What the viewer should know before sending again (UC-02 A9, A10); may be empty. */
  doubts: string[];
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** The question before a notice, or the marked rows, are sent again: "Không" and "Gửi lại". */
export const ResendQuestionDialog = ({
  isOpen,
  question,
  doubts,
  isPending,
  onCancel,
  onConfirm,
}: IResendQuestionDialogProps) => {
  const { t } = useTranslation('notice');

  return (
    <Dialog onOpenChange={onCancel} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{question}</DialogTitle>
        {doubts.length > 0 ? (
          <DialogDescription className={styles.wrapText}>{doubts.join('. ')}</DialogDescription>
        ) : null}
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('resend.no')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm}>
          {isPending ? t('resend.sending') : t('resend.confirm')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
