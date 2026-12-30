import { useId } from 'react';

import {
  DISCREPANCY_ATTACHMENT_MAX_COUNT,
  DISCREPANCY_NOTE_MAX_LENGTH,
  EApiErrorCode,
  JOURNAL_ATTACHMENT_MAX_BYTES,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { AttachmentPicker } from '@/features/journal';
import { getErrorTextKey, hasErrorCode } from '@/lib';
import {
  Button,
  Callout,
  cn,
  Field,
  FieldError,
  FieldLabel,
  formatVnNumber,
  LimitedInput,
} from '@mindra-ui';

import { useResolveForm } from '../use-resolve-form';
import styles from './reconciliation.module.css';

const FILE_MAX_MB = JOURNAL_ATTACHMENT_MAX_BYTES / (1024 * 1024);

interface IResolveFormProps {
  /** Any open line of the group the card is about. */
  discrepancyId: string;
  /** A recalculation is being started: its button waits. */
  isStarting: boolean;
  /** "Tính lại số dư từ sổ" with a valid note. */
  onRecalculate: (note: string) => void;
}

/**
 * What whoever may confirm a difference does on an open line (Figma 736:356150; bước 8, 9): the
 * note, required by both buttons (8a), the evidence files of a marking (8d, 8e), "Đánh dấu đã xử lý"
 * and "Tính lại số dư từ sổ". Both are secondary buttons.
 */
export const ResolveForm = ({ discrepancyId, isStarting, onRecalculate }: IResolveFormProps) => {
  const { t } = useTranslation(['reconciliation', 'journal', 'common']);
  const id = useId();
  const { form, uploads, mark, recalculate, isMarking, error } = useResolveForm({
    discrepancyId,
    onRecalculate,
  });
  const noteError = form.formState.errors.note?.message;
  const noteLimit = {
    field: t('resolve.note'),
    max: formatVnNumber(DISCREPANCY_NOTE_MAX_LENGTH, 0),
  };
  const fileCount = { count: DISCREPANCY_ATTACHMENT_MAX_COUNT };
  const tellError = (): string => {
    if (hasErrorCode(error, EApiErrorCode.DiscrepancyAttachmentLimit)) {
      return t('resolve.fileLimit', fileCount);
    }
    if (hasErrorCode(error, EApiErrorCode.LedgerBusy)) return t('journal:errors.LEDGER_BUSY');
    return t(`common:${getErrorTextKey(error)}`);
  };

  return (
    <form
      noValidate
      className={styles.form}
      onSubmit={(event) => {
        void mark(event);
      }}
    >
      {error ? (
        <Callout title={t('resolve.failed')} tone="destructive">
          {tellError()}
        </Callout>
      ) : null}
      <Field>
        <FieldLabel className={styles.required} htmlFor={id}>
          {t('resolve.note')}
        </FieldLabel>
        <LimitedInput
          aria-required
          aria-describedby={noteError ? `${id}-error` : undefined}
          aria-invalid={Boolean(noteError)}
          autoComplete="off"
          cutNote={t('common:input.cut', noteLimit)}
          id={id}
          maxLength={DISCREPANCY_NOTE_MAX_LENGTH}
          placeholder={t('resolve.notePlaceholder')}
          {...form.register('note')}
        />
        <FieldError id={`${id}-error`}>{noteError ? t(noteError, noteLimit) : null}</FieldError>
      </Field>
      <AttachmentPicker
        hint={t('resolve.filesHint', { ...fileCount, size: FILE_MAX_MB })}
        isDisabled={isMarking}
        uploads={uploads}
      />
      <div className={styles.actions}>
        {/* A file still on its way would be left out of the marking. */}
        <Button disabled={isMarking || uploads.isUploading} type="submit" variant="outline">
          {t('resolve.mark')}
        </Button>
        <Button
          disabled={isStarting}
          variant="outline"
          onClick={() => {
            void recalculate();
          }}
        >
          {t('resolve.recalculate')}
        </Button>
      </div>
      <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('resolve.hint')}</p>
    </form>
  );
};
