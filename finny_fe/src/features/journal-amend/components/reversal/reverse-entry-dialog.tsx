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

import styles from '../correction.module.css';
import { ReverseEntryFields } from './reverse-entry-fields';
import { useReverseEntryForm } from './use-reverse-entry-form';

import type { IJournalEntryDetail, IJournalIssue, ILedgerDayRange } from '@finny/shared';

interface IReverseEntryDialogProps {
  entry: IJournalEntryDetail;
  postingDateRange: ILedgerDayRange | null;
  onClose: () => void;
  onBlocked: (blockers: IJournalIssue[]) => void;
}

/**
 * "Ghi đảo" (UC 4.5 luồng ghi đảo): what it does to the entry, the posting date, the reason, the
 * basis and its files, "Không" and "Ghi đảo". Made from the spec and the dialogs beside it: Figma
 * still draws the page of v0.3.0. Escape or "Không" sends nothing; neither works while the request
 * runs.
 */
export const ReverseEntryDialog = ({
  entry,
  postingDateRange,
  onClose,
  onBlocked,
}: IReverseEntryDialogProps) => {
  const { t } = useTranslation('journalAmend');
  const reversal = useReverseEntryForm(entry, { onReversed: onClose, onBlocked });
  useFocusAfterSend(reversal.isPending);
  const entryNumber = entry.entryNumber ?? '';
  const handleOpenChange = (): void => {
    if (!reversal.isPending) onClose();
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <form noValidate className={styles.form} onSubmit={reversal.submit}>
        <DialogHeader>
          <DialogTitle>{t('reverse.title', { entryNumber })}</DialogTitle>
          <DialogDescription>{t('reverse.description', { entryNumber })}</DialogDescription>
        </DialogHeader>
        <div className={styles.body}>
          {reversal.problem ? (
            <Callout title={t('reverse.failed')} tone="destructive">
              {reversal.problem}
            </Callout>
          ) : null}
          <ReverseEntryFields postingDateRange={postingDateRange} reversal={reversal} />
        </div>
        <DialogFooter className={styles.footer}>
          <Button disabled={reversal.isPending} onClick={onClose} type="button" variant="outline">
            {t('reverse.keep')}
          </Button>
          <Button disabled={reversal.isBusy} type="submit">
            {reversal.isPending ? t('reverse.pending') : t('reverse.submit')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
