import { useId } from 'react';

import { JOURNAL_CANCEL_REASON_MAX_LENGTH } from '@finny/shared';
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
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@mindra-ui';

import styles from './correction.module.css';
import { useCancelEntryForm } from './use-cancel-entry-form';

import type { IJournalEntryDetail, IJournalIssue } from '@finny/shared';

interface ICancelEntryDialogProps {
  entry: IJournalEntryDetail;
  onClose: () => void;
  onBlocked: (blockers: IJournalIssue[]) => void;
}

/**
 * "Hủy bút toán" (Figma 1475:218327, 1475:218634): what cancelling does, the reason, "Không" and the
 * red "Hủy bút toán". Escape or "Không" sends nothing; neither works while the request runs.
 */
export const CancelEntryDialog = ({ entry, onClose, onBlocked }: ICancelEntryDialogProps) => {
  const { t } = useTranslation('journalAmend');
  const reasonId = useId();
  const form = useCancelEntryForm(entry, { onCancelled: onClose, onBlocked });
  useFocusAfterSend(form.isPending);
  const errorId = form.reasonText ? `${reasonId}-error` : undefined;
  const handleOpenChange = (): void => {
    if (!form.isPending) onClose();
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <form noValidate className={styles.form} onSubmit={form.submit}>
        <DialogHeader>
          <DialogTitle>{t('cancel.title')}</DialogTitle>
          <DialogDescription>
            {t('cancel.description', { entryNumber: entry.entryNumber ?? '' })}
          </DialogDescription>
        </DialogHeader>
        <div className={styles.body}>
          {form.problem ? (
            <Callout title={t('cancel.failed')} tone="destructive">
              {form.problem}
            </Callout>
          ) : null}
          <Field>
            <FieldLabel className={styles.required} htmlFor={reasonId}>
              {t('cancel.reason')}
            </FieldLabel>
            <Input
              aria-required
              aria-describedby={errorId}
              aria-invalid={Boolean(form.reasonText)}
              autoComplete="off"
              disabled={form.isPending}
              id={reasonId}
              maxLength={JOURNAL_CANCEL_REASON_MAX_LENGTH}
              {...form.reasonInput}
            />
            <FieldError id={errorId}>{form.reasonText}</FieldError>
          </Field>
        </div>
        <DialogFooter className={styles.footer}>
          <Button disabled={form.isPending} onClick={onClose} type="button" variant="outline">
            {t('cancel.keep')}
          </Button>
          <Button disabled={form.isPending} type="submit" variant="destructive">
            {form.isPending ? t('cancel.pending') : t('cancel.confirm')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
