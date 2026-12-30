import { useId, useState } from 'react';

import { ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, formatVnNumber, LimitedInput } from '@mindra-ui';

import { countOf } from '../format';
import { composeSharedRowSentences } from '../shared-rows-text';
import { useCancelEntryImportForm } from '../use-cancel-entry-import-form';
import styles from './cancel-entry-import-dialog.module.css';
import { EntryConfirmDialog } from './entry-confirm-dialog';

import type { IEntryImportDetail } from '@finny/shared';

interface ICancelEntryImportDialogProps {
  detail: IEntryImportDetail;
  onClose: () => void;
  onCancelled: () => void;
}

/**
 * "Hủy lần nhập tệp so-nhat-ky-chung-07-2025.xlsx?" (design 4.17, 7a, Figma 1665:236466), with the
 * reason, which is kept on every entry cancelled. The drafts of an import posted in part go too, for
 * good.
 */
export const CancelEntryImportDialog = ({
  detail,
  onClose,
  onCancelled,
}: ICancelEntryImportDialogProps) => {
  const { t } = useTranslation('entryImport');
  const { t: tCommon } = useTranslation('common');
  const reasonId = useId();
  // The question stays as it was asked, whatever is read behind it.
  const [asked] = useState(detail);
  const form = useCancelEntryImportForm(asked, onCancelled);
  const errorId = form.reasonText ? `${reasonId}-error` : undefined;
  const label = t('action.cancel.reason.label');

  return (
    <EntryConfirmDialog
      closeLabel={t('action.cancel.close')}
      confirmLabel={t('action.cancel.confirm')}
      isPending={form.isPending}
      onClose={onClose}
      onConfirm={form.submit}
      pendingLabel={t('action.cancel.pending')}
      problemText={form.problemText}
      title={t('action.cancel.title', { fileName: asked.fileName })}
      tone="destructive"
      consequences={[
        t('action.cancel.description'),
        ...(asked.draftCount > 0 ? [t('action.cancel.drafts', countOf(asked.draftCount))] : []),
        ...composeSharedRowSentences(t, asked),
      ]}
    >
      <Field>
        <FieldLabel className={styles.required} htmlFor={reasonId}>
          {label}
        </FieldLabel>
        <LimitedInput
          aria-required
          aria-describedby={errorId}
          aria-invalid={Boolean(form.reasonText)}
          autoComplete="off"
          disabled={form.isPending}
          id={reasonId}
          maxLength={ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH}
          placeholder={t('action.cancel.reason.placeholder')}
          cutNote={tCommon('input.cut', {
            field: label,
            max: formatVnNumber(ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH, 0),
          })}
          {...form.reasonInput}
        />
        <FieldError id={errorId}>{form.reasonText}</FieldError>
      </Field>
    </EntryConfirmDialog>
  );
};
