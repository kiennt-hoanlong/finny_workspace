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

import { composeEndSessionQuestion } from '../format';
import styles from './access-review.module.css';

import type { IReviewSession } from '@finny/shared';

interface IEndReviewSessionDialogProps {
  /** The session asked about; `null` keeps the dialog closed. */
  session: IReviewSession | null;
  isPending: boolean;
  /** Why the last try failed: the question stays, to try again (Z1a). */
  errorText: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Asks before a session is ended (UC 4.12, luồng kết thúc phiên 1): whose, on what device and from
 * what address. The session in use is asked about in the words of K1c (Figma 736:310692).
 */
export const EndReviewSessionDialog = ({
  session,
  isPending,
  errorText,
  onCancel,
  onConfirm,
}: IEndReviewSessionDialogProps) => {
  const { t } = useTranslation('accessReview');
  // Once sent, the answer decides what the page says: it is waited for.
  const handleClose = (): void => {
    if (!isPending) onCancel();
  };

  return (
    <Dialog onOpenChange={handleClose} open={session !== null}>
      <DialogHeader>
        <DialogTitle>
          {t(session?.isCurrent ? 'sessions.endOwn.title' : 'sessions.endOther.title')}
        </DialogTitle>
        <DialogDescription className={styles.question}>
          {session ? composeEndSessionQuestion(session, t) : null}
        </DialogDescription>
      </DialogHeader>
      {errorText ? <Callout title={errorText} tone="destructive" /> : null}
      <DialogFooter>
        <Button disabled={isPending} onClick={handleClose} variant="outline">
          {t('sessions.endOwn.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm} variant="destructive">
          {t(session?.isCurrent ? 'sessions.endOwn.confirm' : 'sessions.endOther.confirm')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
