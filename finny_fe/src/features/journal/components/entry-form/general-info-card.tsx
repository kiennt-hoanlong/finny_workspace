import { useId } from 'react';

import { DOCUMENT_NUMBER_MAX_LENGTH } from '@finny/shared';
import { Controller, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import {
  Button,
  cn,
  DateInput,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectOption,
} from '@mindra-ui';

import { CurrencyField } from './currency-field';
import { EntryCard } from './entry-card';
import styles from './entry-form.module.css';
import { useOpenPeriodHint } from './use-open-period-hint';

import type { IAccountingLookups } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TDocumentNumberApi } from './use-document-number';
import type { IEntryFormReport } from './use-entry-form-report';
import type { TEntryFormApi } from './use-entry-lines';

/** Boxes another flow keeps as the entry has them: "Sửa bút toán" (UF-2) changes neither. */
export type TEntryLockedField = 'documentTypeId' | 'documentNumber';

interface IGeneralInfoCardProps {
  form: TEntryFormApi;
  lookups: IAccountingLookups;
  numbering: TDocumentNumberApi;
  /** The sentence under a box the last save refused. */
  fieldTexts: IEntryFormReport['fieldTexts'];
  /** The currency of the entry changed: the lines follow. */
  onCurrencyChange: () => void;
  /** The posting date changed: the lines at "Ghi sổ" follow. */
  onPostingDateChange: () => void;
  lockedFields: readonly TEntryLockedField[];
  /** Whether the posting date is told to be in an open period. */
  hasPeriodHint: boolean;
  /** Boxes another flow adds at the end of the card: "Lý do sửa *" of UF-2. */
  extra?: ReactNode;
}

/**
 * Card "Thông tin chung" of design 4.2 (Bảng 4.2a). The company is the working one and cannot be
 * changed.
 */
export const GeneralInfoCard = ({
  form,
  lookups,
  numbering,
  fieldTexts,
  onCurrencyChange,
  onPostingDateChange,
  lockedFields,
  hasPeriodHint,
  extra,
}: IGeneralInfoCardProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const { control, register } = form;
  const company = useSessionQuery().data?.activeCompany;
  const [postingDate, template] = useWatch({ control, name: ['postingDate', 'template'] });
  const periodHint = useOpenPeriodHint(hasPeriodHint ? postingDate : null);
  const noteClass = cn(styles.hint, 'mindra-text-xs-regular');

  return (
    <EntryCard
      title={t('entryForm.general.title')}
      aside={
        <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('entryForm.requiredNote')}</p>
      }
    >
      <div className={styles.fields}>
        <Field>
          <FieldLabel className={styles.required} htmlFor={`${id}-company`}>
            {t('entryForm.general.company')}
          </FieldLabel>
          <Select disabled className={styles.select} id={`${id}-company`}>
            <SelectOption>{company?.name}</SelectOption>
          </Select>
        </Field>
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
                aria-invalid={fieldTexts.postingDate ? true : undefined}
                id={`${id}-posting`}
                onBlur={field.onBlur}
                pickerLabel={t('entryForm.general.pickDate')}
                value={field.value}
                onValueChange={(date) => {
                  field.onChange(date);
                  onPostingDateChange();
                }}
              />
            )}
          />
          <FieldError>{fieldTexts.postingDate}</FieldError>
          {!fieldTexts.postingDate && periodHint ? <p className={noteClass}>{periodHint}</p> : null}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-document-date`}>
            {t('entryForm.general.documentDate')}
          </FieldLabel>
          <Controller
            control={control}
            name="documentDate"
            render={({ field }) => (
              <DateInput
                aria-invalid={Boolean(fieldTexts.documentDate)}
                id={`${id}-document-date`}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
                pickerLabel={t('entryForm.general.pickDate')}
                value={field.value}
              />
            )}
          />
          <FieldError>{fieldTexts.documentDate}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-type`}>{t('entryForm.general.documentType')}</FieldLabel>
          <Select
            className={styles.select}
            disabled={lockedFields.includes('documentTypeId')}
            id={`${id}-type`}
            {...register('documentTypeId')}
          >
            <SelectOption value="">{t('entryForm.general.none')}</SelectOption>
            {lookups.documentTypes.map((type) => (
              <SelectOption key={type.id} value={type.id}>
                {type.name}
              </SelectOption>
            ))}
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-number`}>{t('entryForm.general.documentNumber')}</FieldLabel>
          <Input
            aria-invalid={fieldTexts.documentNumber ? true : undefined}
            disabled={numbering.isLocked}
            id={`${id}-number`}
            maxLength={DOCUMENT_NUMBER_MAX_LENGTH}
            onChange={(event) => numbering.type(event.target.value)}
            value={numbering.shown}
          />
          <FieldError>{fieldTexts.documentNumber}</FieldError>
          {!fieldTexts.documentNumber && numbering.isExpectedShown ? (
            <p className={noteClass}>{t('entryForm.general.expectedNumber')}</p>
          ) : null}
          {numbering.hasSystemNumber ? (
            <Button
              className={styles.systemNumber}
              onClick={numbering.takeSystemNumber}
              size="sm"
              variant="outline"
            >
              {t('entryForm.general.useSystemNumber')}
            </Button>
          ) : null}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-template`}>{t('entryForm.general.template')}</FieldLabel>
          <Input disabled readOnly id={`${id}-template`} value={template?.name ?? ''} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-description`}>
            {t('entryForm.general.description')}
          </FieldLabel>
          <Input id={`${id}-description`} {...register('description')} />
        </Field>
        <CurrencyField
          currencies={lookups.currencies}
          form={form}
          onCurrencyChange={onCurrencyChange}
        />
        {extra}
      </div>
    </EntryCard>
  );
};
