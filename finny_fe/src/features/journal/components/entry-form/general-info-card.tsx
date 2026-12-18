import { useId } from 'react';

import { ACCOUNTING_CURRENCY, DOCUMENT_NUMBER_MAX_LENGTH } from '@finny/shared';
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
  NumberInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import { EntryCard } from './entry-card';
import styles from './entry-form.module.css';
import { useOpenPeriodHint } from './use-open-period-hint';

import type { IAccountingLookups } from '@finny/shared';

import type { TDocumentNumberApi } from './use-document-number';
import type { IEntryFormReport } from './use-entry-form-report';
import type { TEntryFormApi } from './use-entry-lines';

interface IGeneralInfoCardProps {
  form: TEntryFormApi;
  lookups: IAccountingLookups;
  numbering: TDocumentNumberApi;
  /** The sentence under a box the last save refused. */
  fieldTexts: IEntryFormReport['fieldTexts'];
}

/**
 * Card "Thông tin chung" of design 4.2 (Bảng 4.2a). The company is the working one and cannot be
 * changed. The rate is 1 in dong.
 */
export const GeneralInfoCard = ({
  form,
  lookups,
  numbering,
  fieldTexts,
}: IGeneralInfoCardProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const { control, register } = form;
  const company = useSessionQuery().data?.activeCompany;
  const [postingDate, currencyCode, template] = useWatch({
    control,
    name: ['postingDate', 'currencyCode', 'template'],
  });
  const periodHint = useOpenPeriodHint(postingDate);
  // Foreign currencies come with their own columns of the table: until then, dong only.
  const currencies = lookups.currencies.filter(
    ({ code, isBase }) => isBase || code === currencyCode,
  );
  const hasCurrency = currencies.some(({ code }) => code === currencyCode);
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
                onValueChange={field.onChange}
                pickerLabel={t('entryForm.general.pickDate')}
                value={field.value}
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
                id={`${id}-document-date`}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
                pickerLabel={t('entryForm.general.pickDate')}
                value={field.value}
              />
            )}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-type`}>{t('entryForm.general.documentType')}</FieldLabel>
          <Select className={styles.select} id={`${id}-type`} {...register('documentTypeId')}>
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
            id={`${id}-number`}
            maxLength={DOCUMENT_NUMBER_MAX_LENGTH}
            onChange={(event) => numbering.type(event.target.value)}
            value={numbering.shown}
          />
          <FieldError>{fieldTexts.documentNumber}</FieldError>
          {!fieldTexts.documentNumber && numbering.isExpectedShown ? (
            <p className={noteClass}>{t('entryForm.general.expectedNumber')}</p>
          ) : null}
          <Button
            className={styles.systemNumber}
            onClick={numbering.takeSystemNumber}
            size="sm"
            variant="outline"
          >
            {t('entryForm.general.useSystemNumber')}
          </Button>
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
        <Field>
          <FieldLabel htmlFor={`${id}-currency`}>{t('entryForm.general.currency')}</FieldLabel>
          <Select className={styles.select} id={`${id}-currency`} {...register('currencyCode')}>
            {hasCurrency ? null : <SelectOption value={currencyCode}>{currencyCode}</SelectOption>}
            {currencies.map(({ code }) => (
              <SelectOption key={code} value={code}>
                {code}
              </SelectOption>
            ))}
          </Select>
        </Field>
        <Field>
          <FieldLabel className={styles.required} htmlFor={`${id}-rate`}>
            {t('entryForm.general.exchangeRate')}
          </FieldLabel>
          <Controller
            control={control}
            name="exchangeRate"
            render={({ field }) => (
              <NumberInput
                aria-required
                aria-invalid={fieldTexts.exchangeRate ? true : undefined}
                disabled={currencyCode === ACCOUNTING_CURRENCY}
                id={`${id}-rate`}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
                value={field.value}
              />
            )}
          />
          <FieldError>{fieldTexts.exchangeRate}</FieldError>
        </Field>
      </div>
    </EntryCard>
  );
};
