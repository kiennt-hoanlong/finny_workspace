import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath, PayHolderLink } from '@/features/journal';
import {
  Button,
  buttonVariants,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  LockIcon,
} from '@mindra-ui';

import { readPendingReversalId } from './correction-blocker-text';
import styles from './correction.module.css';
import { useCorrectionErrorText } from './use-correction-error-text';
import { useCorrectionIssueText } from './use-correction-issue-text';

import type { ICorrectionRefusal } from './use-correction-gate';

interface ICorrectionBlockedDialogProps {
  refusal: ICorrectionRefusal;
  entryNumber: string;
  onClose: () => void;
}

/** The reason the server gave, one at a time (UC 4.5: 1b, then 1c), or the failure to ask it. */
const useRefusalText = (
  { correction, blockers, error }: ICorrectionRefusal,
  entryNumber: string,
): string => {
  const { t } = useTranslation('journalAmend');
  const sayIssue = useCorrectionIssueText({ correction, entryNumber });
  const sayError = useCorrectionErrorText();
  const [blocker] = blockers;
  if (blocker) return sayIssue(blocker);
  return sayError(error) ?? t('blocker.unknown', { verb: t(`verb.${correction}`) });
};

/**
 * The lock box (Figma 1475:219531, 1475:219825): why "Sửa", "Hủy bút toán" or "Ghi đảo" cannot be
 * done now, and "Đóng". What stands in the way is one click away: a draft reversal left from before
 * v0.4.0, or the entry that pays the employee of the original by now.
 */
export const CorrectionBlockedDialog = ({
  refusal,
  entryNumber,
  onClose,
}: ICorrectionBlockedDialogProps) => {
  const { t } = useTranslation('journalAmend');
  const text = useRefusalText(refusal, entryNumber);
  const pendingReversalId = readPendingReversalId(refusal.blockers);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <LockIcon className={styles.lock} size={20} />
        <DialogTitle>{t(`blocked.title.${refusal.correction}`)}</DialogTitle>
        <DialogDescription>{text}</DialogDescription>
      </DialogHeader>
      <DialogFooter className={styles.footer}>
        {pendingReversalId ? (
          <Link
            className={buttonVariants({ variant: 'outline' })}
            to={journalEntryPath(pendingReversalId)}
          >
            {t('blocked.openReversal')}
          </Link>
        ) : null}
        <PayHolderLink issues={refusal.blockers} />
        <Button onClick={onClose} variant="outline">
          {t('blocked.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
