import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import { cn, Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { movePeriodRange } from '../search-params';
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
      className={isInline ? cn(styles.inlineSelect, className) : styles.fieldSelect}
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
  if (isInline) return select;
  return (
    <Field className={cn(styles.field, className)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {select}
      <FieldError id={errorId}>{error}</FieldError>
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

/** "Từ kỳ" and "Đến kỳ" (UC 4.8 bước 1). Choosing one end past the other moves both. */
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
  const handleChange = (end: keyof IPeriodRange, id: string): void => {
    const chosen = periods.find((period) => period.id === id);
    if (chosen) onChange(movePeriodRange(range, end, chosen));
  };

  return (
    <>
      <FilterSelect
        isInline={isInline}
        label={t('filter.fromPeriod')}
        onChange={(id) => handleChange('from', id)}
        options={options}
        value={range.from.id}
      />
      <FilterSelect
        isInline={isInline}
        label={t('filter.toPeriod')}
        onChange={(id) => handleChange('to', id)}
        options={options}
        value={range.to.id}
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
