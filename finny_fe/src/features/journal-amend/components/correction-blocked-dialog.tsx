import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath, useJournalIssueText } from '@/features/journal';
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

import { formatCorrectionBlocker, readPendingReversalId } from './correction-blocker-text';
import styles from './correction.module.css';
import { useCorrectionErrorText } from './use-correction-error-text';

import type { ICorrectionRefusal } from './use-correction-gate';

interface ICorrectionBlockedDialogProps {
  refusal: ICorrectionRefusal;
  entryNumber: string;
  onClose: () => void;
}

/** One sentence for each reason the server gave, in its order, or the one of the failure. */
const useRefusalTexts = (
  { correction, blockers, error }: ICorrectionRefusal,
  entryNumber: string,
) => {
  const { t } = useTranslation('journalAmend');
  const describe = useJournalIssueText();
  const sayError = useCorrectionErrorText();
  const texts = blockers.map(
    (blocker) =>
      formatCorrectionBlocker(t, blocker, { correction, entryNumber }) ??
      describe(blocker) ??
      t('blocker.unknown', { verb: t(`verb.${correction}`) }),
  );
  if (texts.length > 0) return texts;
  return [sayError(error) ?? t('blocker.unknown', { verb: t(`verb.${correction}`) })];
};

/**
 * The lock box (Figma 1475:219531, 1475:219825): why "Sửa", "Hủy bút toán" or "Ghi đảo" cannot be
 * done now, and "Đóng". A reversal waiting as a draft (UC 4.5, 1e) is one click away.
 */
export const CorrectionBlockedDialog = ({
  refusal,
  entryNumber,
  onClose,
}: ICorrectionBlockedDialogProps) => {
  const { t } = useTranslation('journalAmend');
  const texts = useRefusalTexts(refusal, entryNumber);
  const pendingReversalId = readPendingReversalId(refusal.blockers);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <LockIcon className={styles.lock} size={20} />
        <DialogTitle>{t(`blocked.title.${refusal.correction}`)}</DialogTitle>
        <DialogDescription className={styles.reasons}>
          {texts.map((text) => (
            <span key={text}>{text}</span>
          ))}
        </DialogDescription>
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
        <Button onClick={onClose} variant="outline">
          {t('blocked.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
