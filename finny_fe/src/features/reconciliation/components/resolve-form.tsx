import { useId } from 'react';

import { DISCREPANCY_NOTE_MAX_LENGTH, EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, hasErrorCode } from '@/lib';
import { Button, Callout, cn, Field, FieldError, FieldLabel, Input } from '@mindra-ui';

import { useResolveForm } from '../use-resolve-form';
import styles from './reconciliation.module.css';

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
 * note, required by both buttons (8a), "Đánh dấu đã xử lý" and "Tính lại số dư từ sổ". Both are
 * secondary buttons.
 */
export const ResolveForm = ({ discrepancyId, isStarting, onRecalculate }: IResolveFormProps) => {
  const { t } = useTranslation(['reconciliation', 'journal', 'common']);
  const id = useId();
  const { form, mark, recalculate, isMarking, error } = useResolveForm({
    discrepancyId,
    onRecalculate,
  });
  const noteError = form.formState.errors.note?.message;
  const errorText = hasErrorCode(error, EApiErrorCode.LedgerBusy)
    ? t('journal:errors.LEDGER_BUSY')
    : t(`common:${getErrorTextKey(error)}`);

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
          {errorText}
        </Callout>
      ) : null}
      <Field>
        <FieldLabel className={styles.required} htmlFor={id}>
          {t('resolve.note')}
        </FieldLabel>
        <Input
          aria-required
          aria-invalid={Boolean(noteError)}
          autoComplete="off"
          id={id}
          maxLength={DISCREPANCY_NOTE_MAX_LENGTH}
          placeholder={t('resolve.notePlaceholder')}
          {...form.register('note')}
        />
        <FieldError>
          {noteError ? t(noteError, { max: DISCREPANCY_NOTE_MAX_LENGTH }) : null}
        </FieldError>
      </Field>
      <div className={styles.actions}>
        <Button disabled={isMarking} type="submit" variant="outline">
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
