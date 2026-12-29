import { useId } from 'react';

import { DOCUMENT_NUMBER_MAX_LENGTH, JOURNAL_REVERSAL_BASIS_MAX_LENGTH } from '@finny/shared';
import { Controller, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { AttachmentPicker, useOpenPeriodHint } from '@/features/journal';
import { cn, DateInput, Field, FieldError, FieldLabel, formatIsoAsVnDate, Input } from '@mindra-ui';

import { CorrectionCard } from '../correction-card';
import styles from './reversal.module.css';

import type { IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';

import type { useReversalForm } from './use-reversal-form';

interface IReversalFieldsCardProps {
  entry: IJournalEntryDetail;
  check: IJournalAmendCheck;
  reversal: ReturnType<typeof useReversalForm>;
}

/**
 * Card "Bút toán đảo" (Figma 738:43414). Only the posting date, the basis and its files are typed:
 * the rest is what the server will write, shown greyed. The document number is asked only when no
 * numbering rule is in force on the posting date (M-19).
 */
export const ReversalFieldsCard = ({ entry, check, reversal }: IReversalFieldsCardProps) => {
  const { t } = useTranslation('journalAmend');
  const id = useId();
  const { form, uploads, refusal, needsNumber, lacksFiles, isPending } = reversal;
  const { errors } = form.formState;
  const postingDate = useWatch({ control: form.control, name: 'postingDate' });
  const periodHint = useOpenPeriodHint(postingDate);
  const range = check.reversalPostingDateRange;
  const hintClass = cn(styles.hint, 'mindra-text-xs-regular');
  const say = (key: string | undefined): string | undefined =>
    key ? t(key, { max: JOURNAL_REVERSAL_BASIS_MAX_LENGTH }) : undefined;
  // MSG-CHUNG-16 names the box of a date that is no real day.
  const postingDateText = errors.postingDate?.message
    ? t(errors.postingDate.message, { field: t('reverse.postingDate') })
    : refusal.fieldTexts.postingDate;
  const basisText = say(errors.reversalBasis?.message) ?? refusal.fieldTexts.reversalBasis;
  const numberText = say(errors.documentNumber?.message) ?? refusal.fieldTexts.documentNumber;
  const filesText = lacksFiles ? t('reverse.filesRequired') : refusal.fieldTexts.basisFileIds;

  return (
    <CorrectionCard aside={t('reverse.requiredNote')} title={t('reverse.cardTitle')}>
      <div className={styles.fields}>
        <Field className={styles.half}>
          <FieldLabel className={styles.required} htmlFor={`${id}-original`}>
            {t('reverse.original')}
          </FieldLabel>
          <Input
            readOnly
            className={styles.fixed}
            id={`${id}-original`}
            value={entry.entryNumber ?? ''}
          />
        </Field>
        <Field className={styles.half}>
          <FieldLabel className={styles.required} htmlFor={`${id}-posting`}>
            {t('reverse.postingDate')}
          </FieldLabel>
          <Controller
            control={form.control}
            name="postingDate"
            render={({ field }) => (
              <DateInput
                aria-required
                aria-invalid={postingDateText ? true : undefined}
                disabled={isPending}
                id={`${id}-posting`}
                max={range?.to}
                min={range?.from}
                onBlur={field.onBlur}
                onValueChange={(value) => field.onChange(value ?? '')}
                pickerLabel={t('reverse.pickDate')}
                value={field.value}
              />
            )}
          />
          <FieldError>{postingDateText}</FieldError>
          {!postingDateText && periodHint ? <p className={hintClass}>{periodHint}</p> : null}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-document-date`}>{t('reverse.documentDate')}</FieldLabel>
          <Input
            readOnly
            className={styles.fixed}
            id={`${id}-document-date`}
            value={postingDate ? formatIsoAsVnDate(postingDate) : ''}
          />
          <p className={hintClass}>{t('reverse.documentDateHint')}</p>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-type`}>{t('reverse.documentType')}</FieldLabel>
          <Input
            readOnly
            className={styles.fixed}
            id={`${id}-type`}
            value={entry.documentType?.name ?? ''}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-description`}>{t('reverse.description')}</FieldLabel>
          <Input
            readOnly
            className={styles.fixed}
            id={`${id}-description`}
            value={check.reversalDescription}
          />
        </Field>
        {needsNumber ? (
          <Field>
            <FieldLabel className={styles.required} htmlFor={`${id}-number`}>
              {t('reverse.documentNumber')}
            </FieldLabel>
            <Input
              aria-required
              aria-invalid={numberText ? true : undefined}
              autoComplete="off"
              disabled={isPending}
              id={`${id}-number`}
              maxLength={DOCUMENT_NUMBER_MAX_LENGTH}
              {...form.register('documentNumber')}
            />
            <FieldError>{numberText}</FieldError>
          </Field>
        ) : null}
        <Field>
          <FieldLabel className={styles.required} htmlFor={`${id}-reason`}>
            {t('reverse.reason')}
          </FieldLabel>
          <Input
            readOnly
            className={styles.fixed}
            id={`${id}-reason`}
            value={t('reverse.reasonValue')}
          />
        </Field>
        <Field>
          <FieldLabel className={styles.required} htmlFor={`${id}-basis`}>
            {t('reverse.basis')}
          </FieldLabel>
          <Input
            aria-required
            aria-invalid={basisText ? true : undefined}
            autoComplete="off"
            disabled={isPending}
            id={`${id}-basis`}
            maxLength={JOURNAL_REVERSAL_BASIS_MAX_LENGTH}
            placeholder={t('reverse.basisPlaceholder')}
            {...form.register('reversalBasis')}
          />
          <FieldError>{basisText}</FieldError>
        </Field>
        <Field>
          <span className={cn(styles.label, styles.required)}>{t('reverse.files')}</span>
          <AttachmentPicker isDisabled={isPending} uploads={uploads} />
          <FieldError>{filesText}</FieldError>
        </Field>
      </div>
    </CorrectionCard>
  );
};
