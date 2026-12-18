import { useId } from 'react';

import { ACCOUNTING_CURRENCY, EJournalEntryInputMode } from '@finny/shared';
import { Controller, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, NumberInput, Select, SelectOption } from '@mindra-ui';

import styles from './entry-form.module.css';

import type { IAccountingLookups } from '@finny/shared';

import type { TEntryFormApi } from './use-entry-lines';

interface ICurrencyFieldsProps {
  form: TEntryFormApi;
  currencies: IAccountingLookups['currencies'];
  /** The sentence under "Tỷ giá" the last save refused. */
  rateText: string | undefined;
  /** The currency or the rate of the entry changed: the lines follow. */
  onEntryRateChange: () => void;
}

/**
 * "Loại tiền" and "Tỷ giá" of "Thông tin chung" (chốt 18/12 mục 2): the user types the rate of a
 * foreign currency, the lines at "Thực tế" take it. "Cặp Nợ Có" is in dong only.
 */
export const CurrencyFields = ({
  form,
  currencies,
  rateText,
  onEntryRateChange,
}: ICurrencyFieldsProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const { control, register, setValue } = form;
  const [currencyCode, inputMode] = useWatch({ control, name: ['currencyCode', 'inputMode'] });
  const isPairMode = inputMode === EJournalEntryInputMode.Pair;
  const shown = currencies.filter(
    ({ code, isBase }) => !isPairMode || isBase || code === currencyCode,
  );
  const hasCurrency = shown.some(({ code }) => code === currencyCode);

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-currency`}>{t('entryForm.general.currency')}</FieldLabel>
        <Select
          className={styles.select}
          id={`${id}-currency`}
          {...register('currencyCode', {
            onChange: (event: { target: { value: string } }) => {
              // Dong is at 1; a foreign currency waits for its rate.
              const isBase = event.target.value === ACCOUNTING_CURRENCY;
              setValue('exchangeRate', isBase ? 1 : null, { shouldDirty: true });
              onEntryRateChange();
            },
          })}
        >
          {hasCurrency ? null : <SelectOption value={currencyCode}>{currencyCode}</SelectOption>}
          {shown.map(({ code }) => (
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
              aria-invalid={rateText ? true : undefined}
              disabled={currencyCode === ACCOUNTING_CURRENCY}
              id={`${id}-rate`}
              onBlur={field.onBlur}
              value={field.value}
              onValueChange={(rate) => {
                field.onChange(rate);
                onEntryRateChange();
              }}
            />
          )}
        />
        <FieldError>{rateText}</FieldError>
      </Field>
    </>
  );
};
