import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import { cn, Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { isPeriodRangeOrdered } from '../search-params';
import styles from './balances.module.css';

import type { IAccountingOverviewPeriod } from '@finny/shared';

import type { IPeriodRange } from '../search-params';

export interface IFilterOption {
  value: string;
  text: string;
}

interface IFilterSelectProps {
  label: string;
  /**
   * Where the label stands: inside the field, before the value ("Từ kỳ: 01/2027", Figma
   * 736:337366), or above it (Figma 745:26368).
   */
  isInline?: boolean;
  options: readonly IFilterOption[];
  value: string;
  onChange: (value: string) => void;
  /** The refusal the field answers for, under it. */
  error?: string;
  className?: string;
}

/** A select of the filter row of a balance table. */
export const FilterSelect = ({
  label,
  isInline = false,
  options,
  value,
  onChange,
  error,
  className,
}: IFilterSelectProps) => {
  const { t } = useTranslation('ledger');
  const id = useId();
  const errorId = useId();
  const select = (
    <Select
      aria-describedby={error ? errorId : undefined}
      aria-invalid={error ? true : undefined}
      aria-label={isInline ? label : undefined}
      className={styles.fieldSelect}
      id={id}
      onChange={(event) => onChange(event.target.value)}
      value={value}
    >
      {options.map((option) => (
        <SelectOption key={option.value} value={option.value}>
          {isInline ? t('filter.inline', { label, value: option.text }) : option.text}
        </SelectOption>
      ))}
    </Select>
  );
  const refusal = <FieldError id={errorId}>{error}</FieldError>;
  if (isInline) {
    return (
      <div className={cn(styles.inlineField, className)}>
        {select}
        {refusal}
      </div>
    );
  }
  return (
    <Field className={cn(styles.field, className)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {select}
      {refusal}
    </Field>
  );
};

interface IPeriodRangeSelectsProps {
  /** Newest first, as the overview gives them. */
  periods: readonly IAccountingOverviewPeriod[];
  range: IPeriodRange;
  isInline?: boolean;
  onChange: (next: { fromPeriod: string; toPeriod: string }) => void;
}

/** "Từ kỳ" and "Đến kỳ" (UC 4.8 bước 1), refused under "Đến kỳ" when they are not in order (1a). */
export const PeriodRangeSelects = ({
  periods,
  range,
  isInline,
  onChange,
}: IPeriodRangeSelectsProps) => {
  const { t } = useTranslation('ledger');
  const options = periods.map(({ id, startDate }) => ({
    value: id,
    text: formatMonth(startDate),
  }));
  const { from, to } = range;

  return (
    <>
      <FilterSelect
        isInline={isInline}
        label={t('filter.fromPeriod')}
        onChange={(id) => onChange({ fromPeriod: id, toPeriod: to.id })}
        options={options}
        value={from.id}
      />
      <FilterSelect
        error={isPeriodRangeOrdered(range) ? undefined : t('filter.periodsOrder')}
        isInline={isInline}
        label={t('filter.toPeriod')}
        onChange={(id) => onChange({ fromPeriod: from.id, toPeriod: id })}
        options={options}
        value={to.id}
      />
    </>
  );
};

/** Until the foreign-currency columns are drawn, the tables only come in dong. */
const ALL_CURRENCIES = '';

const keepCurrency = (): void => {};

/** "Loại tiền" as the design draws it: for now it only offers "Tất cả". */
export const CurrencySelect = ({ isInline }: { isInline?: boolean }) => {
  const { t } = useTranslation('ledger');
  return (
    <FilterSelect
      isInline={isInline}
      label={t('filter.currency')}
      onChange={keepCurrency}
      options={[{ value: ALL_CURRENCIES, text: t('filter.allCurrencies') }]}
      value={ALL_CURRENCIES}
    />
  );
};
