import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  LockIcon,
} from '@mindra-ui';

import styles from './fiscal-year.module.css';

interface IPeriodBlockedDialogProps {
  /** `MM/YYYY`. */
  period: string;
  /** The sentence of 1a, 1b, 1c, 2a or 2b. */
  reason: string;
  onClose: () => void;
}

/**
 * Mở lại 1a to 2b (Figma 1475:267243, 1475:267726, 1475:267960; Dialog Type=Blocked): the lock
 * icon, "Chưa mở lại được kỳ …", the sentence of the refusal, and "Đóng" only.
 */
export const PeriodBlockedDialog = ({ period, reason, onClose }: IPeriodBlockedDialogProps) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <Dialog open className={styles.blockedDialog} onOpenChange={onClose}>
      <DialogHeader>
        <LockIcon aria-hidden="true" className={styles.blockedIcon} />
        <DialogTitle>{t('periodReopen.blockedTitle', { period })}</DialogTitle>
        <DialogDescription>{reason}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
