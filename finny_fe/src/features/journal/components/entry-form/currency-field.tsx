import { useId } from 'react';

import { EJournalEntryInputMode } from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import styles from './entry-form.module.css';

import type { IAccountingLookups } from '@finny/shared';

import type { TEntryFormApi } from './use-entry-lines';

interface ICurrencyFieldProps {
  form: TEntryFormApi;
  currencies: IAccountingLookups['currencies'];
  /** The currency of the entry changed: the lines follow. */
  onCurrencyChange: () => void;
}

/**
 * "Loại tiền" of "Thông tin chung" (Bảng 4.2a). An entry has one currency and no rate of its own:
 * each line has the rate its two amounts give. "Cặp Nợ Có" is in dong only.
 */
export const CurrencyField = ({ form, currencies, onCurrencyChange }: ICurrencyFieldProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const { control, register } = form;
  const [currencyCode, inputMode] = useWatch({ control, name: ['currencyCode', 'inputMode'] });
  const isPairMode = inputMode === EJournalEntryInputMode.Pair;
  const shown = currencies.filter(
    ({ code, isBase }) => !isPairMode || isBase || code === currencyCode,
  );
  const hasCurrency = shown.some(({ code }) => code === currencyCode);

  return (
    <Field className={styles.wide}>
      <FieldLabel htmlFor={id}>{t('entryForm.general.currency')}</FieldLabel>
      <Select
        className={styles.select}
        id={id}
        {...register('currencyCode', { onChange: onCurrencyChange })}
      >
        {hasCurrency ? null : <SelectOption value={currencyCode}>{currencyCode}</SelectOption>}
        {shown.map(({ code }) => (
          <SelectOption key={code} value={code}>
            {code}
          </SelectOption>
        ))}
      </Select>
    </Field>
  );
};
