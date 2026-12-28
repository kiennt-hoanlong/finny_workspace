import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { useUnsavedChanges } from '@/lib';
import { readIsoDate } from '@mindra-ui';

import { getDatesForYear } from './fiscal-year-view';
import { FISCAL_YEAR_PATTERN, fiscalYearFormSchema } from './schemas';

import type { UseFormReturn } from 'react-hook-form';

import type { TFiscalYearFormValues } from './schemas';
import type { IFiscalYearDatesBase } from './types';

type TFileField = 'taxNoticeFile' | 'fsFile';

const FOUR_DIGITS = 4;

/**
 * The form of Bảng 4.3 and the fields that follow one another: a change of "Năm" fills both dates
 * again (row 2), and a change of the year or of a date puts "Kỳ đầu tiên dùng Finny" back to
 * period 1 (row 11). They change on the user's own action, so in handlers, not in effects.
 */
export const useFiscalYearForm = (
  defaultValues: TFiscalYearFormValues,
  base: IFiscalYearDatesBase,
) => {
  const form = useForm<TFiscalYearFormValues>({
    resolver: zodResolver(fiscalYearFormSchema),
    defaultValues,
  });
  const { isDirty, isSubmitted } = form.formState;
  // A change of the working company asks before it drops what was typed here.
  useUnsavedChanges(isDirty);

  const set = <TName extends keyof TFiscalYearFormValues>(
    name: TName,
    value: TFiscalYearFormValues[TName],
  ): void => {
    // `setValue` types its value by path; every field here is a top-level key of the form.
    form.setValue<keyof TFiscalYearFormValues>(name, value, {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });
  };
  /**
   * Row 11: a change of the year or of a date puts the first period back to period 1, which
   * starts on the first day of the year, even mid-month (5e1). When the three are back to what
   * the form opened with, so is the first period: nothing changed, so nothing is sent for it.
   */
  const resetFirstPeriod = (): void => {
    if (!base.isFirstYear) return;
    const { year, startDate, endDate } = form.getValues();
    const isAsOpened =
      year === defaultValues.year &&
      startDate === defaultValues.startDate &&
      endDate === defaultValues.endDate;
    const firstPeriodStart = readIsoDate(startDate) ?? '';
    set('firstPeriodStart', isAsOpened ? defaultValues.firstPeriodStart : firstPeriodStart);
  };

  const changeYear = (text: string): void => {
    const year = text.replace(/\D/g, '').slice(0, FOUR_DIGITS);
    set('year', year);
    if (!FISCAL_YEAR_PATTERN.test(year)) return;
    // The year the form opened with comes back with its own dates, which a first year of a new
    // company does not get from the rule (15/11 to 31/12 of the next year).
    const dates = year === defaultValues.year ? defaultValues : getDatesForYear(Number(year), base);
    set('startDate', dates.startDate);
    set('endDate', dates.endDate);
    resetFirstPeriod();
  };
  const changeStartDate = (startDate: string | null): void => {
    set('startDate', startDate);
    resetFirstPeriod();
  };
  const changeEndDate = (endDate: string | null): void => {
    set('endDate', endDate);
    resetFirstPeriod();
  };
  /**
   * The statements go with their issue date (Bảng 4.3 row 12). Called when the date box is left:
   * the box is empty for a moment while another date is typed over, and the file stays then.
   */
  const dropStatementsIfNoDate = (): void => {
    if (form.getValues('fsIssuedOn') === null && form.getValues('fsFile')) set('fsFile', null);
  };
  /** A picked file is checked at once: one over 20 MB says so under its box (5g, 3e). */
  const changeFile = (name: TFileField, file: File | null): void => {
    form.setValue(name, file ? { id: null, fileName: file.name, file } : null, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  return {
    form,
    isDirty,
    set,
    changeYear,
    changeStartDate,
    changeEndDate,
    dropStatementsIfNoDate,
    changeFile,
  };
};

export type TFiscalYearFormApi = UseFormReturn<TFiscalYearFormValues>;
export type TFiscalYearFormHandlers = Omit<
  ReturnType<typeof useFiscalYearForm>,
  'form' | 'isDirty'
>;
