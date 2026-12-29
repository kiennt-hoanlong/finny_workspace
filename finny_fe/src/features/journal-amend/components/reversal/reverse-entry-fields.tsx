import { useId } from 'react';

import { DOCUMENT_NUMBER_MAX_LENGTH, JOURNAL_REVERSAL_BASIS_MAX_LENGTH } from '@finny/shared';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { AttachmentPicker } from '@/features/journal';
import {
  cn,
  DateInput,
  Field,
  FieldError,
  FieldLabel,
  formatVnNumber,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import styles from '../correction.module.css';

import type { ILedgerDayRange } from '@finny/shared';

import type { useReverseEntryForm } from './use-reverse-entry-form';

interface IReverseEntryFieldsProps {
  reversal: ReturnType<typeof useReverseEntryForm>;
  /** The days the calendar offers. A day typed outside them is refused by the server. */
  postingDateRange: ILedgerDayRange | null;
}

/** The boxes of "Ghi đảo", in the order of the field table of UC 4.5. */
export const ReverseEntryFields = ({ reversal, postingDateRange }: IReverseEntryFieldsProps) => {
  const { t } = useTranslation('journalAmend');
  const { t: tCommon } = useTranslation('common');
  const id = useId();
  const { form, uploads, needsNumber, textOf, isPending } = reversal;
  // Known to the form before the basis below it: the cursor goes to the first box that is wrong.
  const {
    field: { ref: dateRef, value: day, onBlur: handleDateBlur, onChange: handleDateChange },
  } = useController({ control: form.control, name: 'postingDate' });
  const dateText = textOf('postingDate');
  const numberText = textOf('documentNumber');
  const basisText = textOf('reversalBasis');
  const filesText = textOf('basisFileIds');
  const sayCut = (field: string, max: number): string =>
    tCommon('input.cut', { field, max: formatVnNumber(max, 0) });

  return (
    <>
      <Field>
        <FieldLabel className={styles.required} htmlFor={`${id}-date`}>
          {t('reverse.postingDate')}
        </FieldLabel>
        <DateInput
          ref={dateRef}
          aria-required
          aria-describedby={dateText ? `${id}-date-error` : undefined}
          aria-invalid={Boolean(dateText)}
          disabled={isPending}
          id={`${id}-date`}
          max={postingDateRange?.to}
          min={postingDateRange?.from}
          onBlur={handleDateBlur}
          onValueChange={(value) => handleDateChange(value ?? '')}
          pickerLabel={t('reverse.pickDate')}
          value={day}
        />
        <FieldError id={`${id}-date-error`}>{dateText}</FieldError>
      </Field>
      {needsNumber ? (
        <Field>
          <FieldLabel className={styles.required} htmlFor={`${id}-number`}>
            {t('reverse.documentNumber')}
          </FieldLabel>
          <LimitedInput
            aria-required
            aria-describedby={numberText ? `${id}-number-error` : undefined}
            aria-invalid={Boolean(numberText)}
            autoComplete="off"
            cutNote={sayCut(t('reverse.documentNumber'), DOCUMENT_NUMBER_MAX_LENGTH)}
            disabled={isPending}
            id={`${id}-number`}
            maxLength={DOCUMENT_NUMBER_MAX_LENGTH}
            {...form.register('documentNumber')}
          />
          <FieldError id={`${id}-number-error`}>{numberText}</FieldError>
        </Field>
      ) : null}
      <Field>
        <FieldLabel className={styles.required} htmlFor={`${id}-reason`}>
          {t('reverse.reason')}
        </FieldLabel>
        {/* The one reason there is (UC 4.5): the server takes a reversal for no other. */}
        <Select className={styles.select} disabled={isPending} id={`${id}-reason`}>
          <SelectOption>{t('reverse.reasonValue')}</SelectOption>
        </Select>
      </Field>
      <Field>
        <FieldLabel className={styles.required} htmlFor={`${id}-basis`}>
          {t('reverse.basis')}
        </FieldLabel>
        <LimitedInput
          aria-required
          aria-describedby={basisText ? `${id}-basis-error` : undefined}
          aria-invalid={Boolean(basisText)}
          autoComplete="off"
          cutNote={sayCut(t('reverse.basis'), JOURNAL_REVERSAL_BASIS_MAX_LENGTH)}
          disabled={isPending}
          id={`${id}-basis`}
          maxLength={JOURNAL_REVERSAL_BASIS_MAX_LENGTH}
          placeholder={t('reverse.basisPlaceholder')}
          {...form.register('reversalBasis')}
        />
        <FieldError id={`${id}-basis-error`}>{basisText}</FieldError>
      </Field>
      <Field
        aria-describedby={filesText ? `${id}-files-error` : undefined}
        aria-labelledby={`${id}-files`}
      >
        <span className={cn(styles.required, 'mindra-text-sm-medium')} id={`${id}-files`}>
          {t('reverse.files')}
        </span>
        <AttachmentPicker isDisabled={isPending} uploads={uploads} />
        <FieldError id={`${id}-files-error`}>{filesText}</FieldError>
      </Field>
    </>
  );
};
