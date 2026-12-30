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
import { DescriptionField } from './description-field';
import { DocumentTypeField } from './document-type-field';
import { EntryCard } from './entry-card';
import styles from './entry-form.module.css';
import { useOpenPeriodHint } from './use-open-period-hint';

import type { IAccountingLookups } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TEntryFieldName } from '../../issue-field';
import type { TDocumentNumberApi } from './use-document-number';
import type { IEntryFormReport } from './use-entry-form-report';
import type { TEntryFormApi } from './use-entry-lines';

/** Boxes another flow keeps out of the hands of the user, as "Sửa bút toán" (UF-2) does. */
export type TEntryLockedField =
  'postingDate' | 'documentTypeId' | 'documentNumber' | 'documentDate';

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
  /** Boxes another flow adds at the end of the card: "Lý do *" of UF-2. */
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
  const { control } = form;
  const company = useSessionQuery().data?.activeCompany;
  const [postingDate, template] = useWatch({ control, name: ['postingDate', 'template'] });
  const periodHint = useOpenPeriodHint(hasPeriodHint ? postingDate : null);
  const noteClass = cn(styles.hint, 'mindra-text-xs-regular');
  const getErrorId = (name: TEntryFieldName): string | undefined =>
    fieldTexts[name] ? `${id}-${name}-error` : undefined;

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
                aria-describedby={getErrorId('postingDate')}
                aria-invalid={fieldTexts.postingDate ? true : undefined}
                disabled={lockedFields.includes('postingDate')}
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
          <FieldError id={getErrorId('postingDate')}>{fieldTexts.postingDate}</FieldError>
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
                aria-describedby={getErrorId('documentDate')}
                aria-invalid={Boolean(fieldTexts.documentDate)}
                disabled={lockedFields.includes('documentDate')}
                id={`${id}-document-date`}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
                pickerLabel={t('entryForm.general.pickDate')}
                value={field.value}
              />
            )}
          />
          <FieldError id={getErrorId('documentDate')}>{fieldTexts.documentDate}</FieldError>
        </Field>
        <DocumentTypeField
          documentTypes={lookups.documentTypes}
          error={fieldTexts.documentTypeId}
          form={form}
          isLocked={lockedFields.includes('documentTypeId')}
        />
        <Field>
          <FieldLabel htmlFor={`${id}-number`}>{t('entryForm.general.documentNumber')}</FieldLabel>
          <Input
            aria-describedby={getErrorId('documentNumber')}
            aria-invalid={fieldTexts.documentNumber ? true : undefined}
            disabled={numbering.isLocked}
            id={`${id}-number`}
            maxLength={DOCUMENT_NUMBER_MAX_LENGTH}
            onChange={(event) => numbering.type(event.target.value)}
            value={numbering.shown}
          />
          <FieldError id={getErrorId('documentNumber')}>{fieldTexts.documentNumber}</FieldError>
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
        <DescriptionField error={fieldTexts.description} form={form} />
        <CurrencyField
          currencies={lookups.currencies}
          error={fieldTexts.currencyCode}
          form={form}
          onCurrencyChange={onCurrencyChange}
        />
        {extra}
      </div>
    </EntryCard>
  );
};
