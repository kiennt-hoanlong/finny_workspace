import { useId } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isUnreadableDay } from '@/lib';
import { DateInput, Field, FieldError, FieldLabel, readIsoDate } from '@mindra-ui';

import { ledgerDaysSchema } from '../form-schemas';
import styles from './account-ledger.module.css';

import type { ILedgerDayRange } from '@finny/shared';

import type { TLedgerDaysInput } from '../form-schemas';

type TDayEnd = keyof TLedgerDaysInput;

const OTHER_END = { from: 'to', to: 'from' } as const;

interface ILedgerDayFieldsProps {
  /** The days of the ledger on screen. */
  days: ILedgerDayRange;
  /** Told the two days once they make a range; the ledger on screen stays until then. */
  onChange: (days: ILedgerDayRange) => void;
}

/**
 * "Từ ngày" and "Đến ngày" of a ledger (design 4.7, 1c). A day that leaves the range backwards is
 * refused under "Đến ngày", and a text that is no day under its box once it is left (MSG-CHUNG-16).
 * Neither asks for anything: the ledger of the days before stays on screen.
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
    trigger,
    clearErrors,
    getValues,
    formState: { errors, isSubmitted },
  } = useForm<TLedgerDaysInput>({
    resolver: zodResolver(ledgerDaysSchema),
    // Follows the address: the back button, or a trace, brings other days in.
    values: { from: days.from, to: days.to },
    // Checked by the handlers below, not at each key: a day half typed is not wrong yet.
    reValidateMode: 'onSubmit',
  });

  const commit = handleSubmit(({ from, to }) => {
    if (from && to) onChange({ from, to });
  });
  // A day half typed asks for nothing: it is checked once it is whole, or once its box is left.
  const handleDay = (end: TDayEnd, day: string | null): void => {
    if (readIsoDate(day)) {
      void commit();
      return;
    }
    // The two days are no longer compared; the other box keeps a sentence of its own.
    const other = OTHER_END[end];
    clearErrors(isUnreadableDay(getValues(other)) ? end : [end, other]);
    if (day === null && isSubmitted) void trigger(end);
  };
  const handleLeave = (end: TDayEnd): void => {
    if (isUnreadableDay(getValues(end))) void trigger(end);
  };
  const fromError = errors.from?.message;
  const toError = errors.to?.message;
  const tell = (error: string | undefined, labelKey: string): string | undefined =>
    error ? t(error, { field: t(labelKey) }) : undefined;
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
              onBlur={() => handleLeave('from')}
              pickerLabel={t('filter.pickFromDay')}
              value={field.value}
              onValueChange={(day) => {
                field.onChange(day);
                handleDay('from', day);
              }}
            />
          )}
        />
        <FieldError id={fromErrorId}>{tell(fromError, 'filter.fromDay')}</FieldError>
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
              onBlur={() => handleLeave('to')}
              pickerLabel={t('filter.pickToDay')}
              value={field.value}
              onValueChange={(day) => {
                field.onChange(day);
                handleDay('to', day);
              }}
            />
          )}
        />
        <FieldError id={toErrorId}>{tell(toError, 'filter.toDay')}</FieldError>
      </Field>
    </>
  );
};
