import { useId } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { DateInput, Field, FieldError, FieldLabel } from '@mindra-ui';

import { ledgerDaysSchema } from '../form-schemas';
import styles from './account-ledger.module.css';

import type { ILedgerDayRange } from '@finny/shared';

import type { TLedgerDaysInput } from '../form-schemas';

interface ILedgerDayFieldsProps {
  /** The days of the ledger on screen. */
  days: ILedgerDayRange;
  /** Told the two days once they make a range; the ledger on screen stays until then. */
  onChange: (days: ILedgerDayRange) => void;
}

/**
 * "Từ ngày" and "Đến ngày" of a ledger (design 4.7, 1c). A day that leaves the range backwards is
 * refused under "Đến ngày" and asks for nothing: the ledger of the days before stays on screen.
 */
export const LedgerDayFields = ({ days, onChange }: ILedgerDayFieldsProps) => {
  const { t } = useTranslation('ledger');
  const fromId = useId();
  const toId = useId();
  const fromErrorId = useId();
  const toErrorId = useId();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<TLedgerDaysInput>({
    resolver: zodResolver(ledgerDaysSchema),
    // Follows the address: the back button, or a trace, brings other days in.
    values: { from: days.from, to: days.to },
  });

  const commit = handleSubmit(({ from, to }) => {
    if (from && to) onChange({ from, to });
  });
  // A day half typed reads as no day: it is checked once it is whole.
  const handleDay = (onField: (day: string | null) => void, day: string | null): void => {
    onField(day);
    if (day) void commit();
  };
  const fromError = errors.from?.message;
  const toError = errors.to?.message;
  // Only a refusal of the form is passed on: the field marks a day it cannot read by itself.
  const describe = (error: string | undefined, errorId: string) =>
    error ? { 'aria-describedby': errorId, 'aria-invalid': true } : {};

  return (
    <>
      <Field className={styles.day}>
        <FieldLabel htmlFor={fromId}>{t('filter.fromDay')}</FieldLabel>
        <Controller
          control={control}
          name="from"
          render={({ field }) => (
            <DateInput
              {...describe(fromError, fromErrorId)}
              id={fromId}
              onValueChange={(day) => handleDay(field.onChange, day)}
              pickerLabel={t('filter.pickFromDay')}
              value={field.value}
            />
          )}
        />
        <FieldError id={fromErrorId}>{fromError ? t(fromError) : undefined}</FieldError>
      </Field>
      <Field className={styles.day}>
        <FieldLabel htmlFor={toId}>{t('filter.toDay')}</FieldLabel>
        <Controller
          control={control}
          name="to"
          render={({ field }) => (
            <DateInput
              {...describe(toError, toErrorId)}
              id={toId}
              onValueChange={(day) => handleDay(field.onChange, day)}
              pickerLabel={t('filter.pickToDay')}
              value={field.value}
            />
          )}
        />
        <FieldError id={toErrorId}>{toError ? t(toError) : undefined}</FieldError>
      </Field>
    </>
  );
};
