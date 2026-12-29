import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from '../correction.module.css';
import { getReversalNumbers } from '../reversal-numbers';

import type { IJournalEntryDetail } from '@finny/shared';

interface IAmendReversalDialogProps {
  /** A reversal. */
  entry: IJournalEntryDetail;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Before the form of a reversal opens (UC 4.5, 1d; Figma 1665:219445): which entry it turns around.
 * "Không" or Escape leaves it as it is.
 */
export const AmendReversalDialog = ({ entry, onClose, onConfirm }: IAmendReversalDialogProps) => {
  const { t } = useTranslation('journalAmend');

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('reversal.title')}</DialogTitle>
        <DialogDescription>{t('reversal.amend', getReversalNumbers(entry))}</DialogDescription>
      </DialogHeader>
      <DialogFooter className={styles.footer}>
        <Button onClick={onClose} variant="outline">
          {t('reversal.keep')}
        </Button>
        <Button onClick={onConfirm}>{t('reversal.confirmAmend')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
