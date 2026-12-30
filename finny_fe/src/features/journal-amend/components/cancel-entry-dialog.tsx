import { EJournalEntryKind, JOURNAL_CANCEL_REASON_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { PayHolderLink } from '@/features/journal';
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

import styles from './correction.module.css';
import { ReasonField } from './reason-field';
import { getReversalNumbers } from './reversal-numbers';
import { useCancelEntryForm } from './use-cancel-entry-form';

import type { IJournalEntryDetail } from '@finny/shared';

interface ICancelEntryDialogProps {
  entry: IJournalEntryDetail;
  onClose: () => void;
}

/**
 * "Hủy bút toán" (Figma 1475:218327, 1475:218634): what cancelling does, the reason, "Không" and the
 * red "Hủy bút toán". Of a reversal (1d; Figma 1818:448024), it says which entry goes back to the
 * books and asks "Vẫn hủy". Escape or "Không" sends nothing; neither works while the request runs.
 */
export const CancelEntryDialog = ({ entry, onClose }: ICancelEntryDialogProps) => {
  const { t } = useTranslation('journalAmend');
  const form = useCancelEntryForm(entry, onClose);
  useFocusAfterSend(form.isPending);
  const isReversal = entry.kind === EJournalEntryKind.Reversal;
  const confirmText = t(isReversal ? 'reversal.confirmCancel' : 'cancel.confirm');
  const handleOpenChange = (): void => {
    if (!form.isPending) onClose();
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <form noValidate className={styles.form} onSubmit={form.submit}>
        <DialogHeader>
          <DialogTitle>{t(isReversal ? 'reversal.title' : 'cancel.title')}</DialogTitle>
          <DialogDescription>
            {t(isReversal ? 'reversal.cancel' : 'cancel.description', getReversalNumbers(entry))}
          </DialogDescription>
        </DialogHeader>
        <div className={styles.body}>
          {form.problem ? (
            <Callout title={t('cancel.failed')} tone="destructive">
              <p>{form.problem}</p>
              <PayHolderLink isInNotice issues={form.issues} />
            </Callout>
          ) : null}
          <ReasonField
            error={form.reasonError}
            isDisabled={form.isPending}
            label={t('cancel.reason')}
            maxLength={JOURNAL_CANCEL_REASON_MAX_LENGTH}
            registration={form.reasonInput}
          />
        </div>
        <DialogFooter className={styles.footer}>
          <Button disabled={form.isPending} onClick={onClose} type="button" variant="outline">
            {t('cancel.keep')}
          </Button>
          <Button disabled={form.isPending} type="submit" variant="destructive">
            {form.isPending ? t('cancel.pending') : confirmText}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
