import { useId } from 'react';

import { JOURNAL_ATTACHMENT_REASON_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { AttachmentPicker } from '@/features/journal';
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

import styles from '../correction.module.css';
import { useAttachFilesForm } from './use-attach-files-form';

import type { IJournalEntryDetail } from '@finny/shared';

interface IAttachFilesDialogProps {
  entry: IJournalEntryDetail;
  onClose: () => void;
}

/**
 * "Đính kèm tệp" of a posted entry (UC 4.5, QT-11): the files, the reason, "Không" and "Đính kèm".
 * Temporary: the design draws the button only (Figma 4.9 bước 5), not what it opens. Escape or
 * "Không" sends nothing; neither works while the request runs.
 */
export const AttachFilesDialog = ({ entry, onClose }: IAttachFilesDialogProps) => {
  const { t } = useTranslation('journalAmend');
  const reasonId = useId();
  const form = useAttachFilesForm(entry, onClose);
  const errorId = form.reasonText ? `${reasonId}-error` : undefined;
  const handleOpenChange = (): void => {
    if (!form.isPending) onClose();
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <form noValidate className={styles.form} onSubmit={form.submit}>
        <DialogHeader>
          <DialogTitle>{t('attach.title')}</DialogTitle>
          <DialogDescription>
            {t('attach.description', { entryNumber: entry.entryNumber ?? '' })}
          </DialogDescription>
        </DialogHeader>
        <div className={styles.body}>
          {form.problem ? (
            <Callout title={t('attach.failed')} tone="destructive">
              {form.problem}
            </Callout>
          ) : null}
          <Field>
            <span className={styles.required}>{t('attach.files')}</span>
            <AttachmentPicker isDisabled={form.isPending} uploads={form.uploads} />
            <FieldError>{form.filesText}</FieldError>
          </Field>
          <Field>
            <FieldLabel className={styles.required} htmlFor={reasonId}>
              {t('attach.reason')}
            </FieldLabel>
            <Input
              aria-required
              aria-describedby={errorId}
              aria-invalid={Boolean(form.reasonText)}
              autoComplete="off"
              disabled={form.isPending}
              id={reasonId}
              maxLength={JOURNAL_ATTACHMENT_REASON_MAX_LENGTH}
              {...form.reasonInput}
            />
            <FieldError id={errorId}>{form.reasonText}</FieldError>
          </Field>
        </div>
        <DialogFooter className={styles.footer}>
          <Button disabled={form.isPending} onClick={onClose} type="button" variant="outline">
            {t('attach.keep')}
          </Button>
          <Button disabled={form.isBusy} type="submit">
            {form.isPending ? t('attach.pending') : t('attach.confirm')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
