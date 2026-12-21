import { useId } from 'react';

import { EJournalEntryRelation, JOURNAL_REASON_MAX_LENGTH } from '@finny/shared';
import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, DateInput, Field, FieldError, FieldLabel, formatIsoAsVnDate, Input } from '@mindra-ui';

import { EntryCard } from './entry-card';
import styles from './entry-form.module.css';
import { useOpenPeriodHint } from './use-open-period-hint';

import type { IJournalEntryDetail } from '@finny/shared';

import type { TReversalDraftApi } from './use-reversal-draft-form';

interface ILockedBoxProps {
  label: string;
  value: string;
  hint?: string;
  error?: string;
}

/** A box of the reversal the server keeps as saved. */
const LockedBox = ({ label, value, hint, error }: ILockedBoxProps) => {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input disabled readOnly id={id} value={value} />
      <FieldError>{error}</FieldError>
      {hint && !error ? <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{hint}</p> : null}
    </Field>
  );
};

interface IReversalDraftFieldsProps {
  entry: IJournalEntryDetail;
  draft: TReversalDraftApi;
}

/** Card "Bút toán đảo": the posting date and "Căn cứ quy định" are typed, the rest is locked. */
export const ReversalDraftFields = ({ entry, draft }: IReversalDraftFieldsProps) => {
  const { t } = useTranslation(['journal', 'journalAmend']);
  const id = useId();
  const { control, formState, register } = draft.form;
  const { postingDate, documentNumber, report } = draft;
  const periodHint = useOpenPeriodHint(postingDate);
  const original = entry.related.find(
    ({ relation }) => relation === EJournalEntryRelation.Original,
  );
  const basisKey = formState.errors.reversalBasis?.message;
  const postingDateText = report.fieldTexts.postingDate;
  const noteClass = cn(styles.note, 'mindra-text-xs-regular');

  return (
    <EntryCard
      aside={<p className={noteClass}>{t('entryForm.requiredNote')}</p>}
      title={t('journalAmend:reverse.cardTitle')}
    >
      <div className={styles.fields}>
        <LockedBox label={t('journalAmend:reverse.original')} value={original?.entryNumber ?? ''} />
        <Field>
          <FieldLabel className={styles.required} htmlFor={`${id}-posting`}>
            {t('entryForm.general.postingDate')}
          </FieldLabel>
          <Controller
            control={control}
            name="postingDate"
            render={({ field }) => (
              <DateInput
                aria-required
                aria-invalid={postingDateText ? true : undefined}
                id={`${id}-posting`}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
                pickerLabel={t('entryForm.general.pickDate')}
                value={field.value}
              />
            )}
          />
          <FieldError>{postingDateText}</FieldError>
          {!postingDateText && periodHint ? <p className={noteClass}>{periodHint}</p> : null}
        </Field>
        <LockedBox
          hint={t('journalAmend:reverse.documentDateHint')}
          label={t('entryForm.general.documentDate')}
          value={postingDate ? formatIsoAsVnDate(postingDate) : ''}
        />
        <LockedBox
          label={t('entryForm.general.documentType')}
          value={entry.documentType?.name ?? ''}
        />
        <LockedBox
          error={report.fieldTexts.documentNumber}
          label={t('entryForm.general.documentNumber')}
          value={documentNumber}
        />
        <LockedBox label={t('entryForm.general.description')} value={entry.description} />
        <LockedBox
          label={t('journalAmend:reverse.reason')}
          value={t('journalAmend:reverse.reasonValue')}
        />
        <Field>
          <FieldLabel className={styles.required} htmlFor={`${id}-basis`}>
            {t('journalAmend:reverse.basis')}
          </FieldLabel>
          <Input
            aria-required
            aria-invalid={basisKey ? true : undefined}
            autoComplete="off"
            id={`${id}-basis`}
            maxLength={JOURNAL_REASON_MAX_LENGTH}
            placeholder={t('journalAmend:reverse.basisPlaceholder')}
            {...register('reversalBasis')}
          />
          <FieldError>{basisKey ? t(basisKey) : undefined}</FieldError>
        </Field>
      </div>
    </EntryCard>
  );
};
