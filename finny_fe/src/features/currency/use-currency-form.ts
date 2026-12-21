import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { CURRENCY_DECIMAL_CHOICES } from './config';
import { currencyFormSchema } from './schemas';

import type { ICreateCurrencyInput, ICurrency } from '@finny/shared';

import type { ICurrencyFormValues } from './schemas';

/** The choice of the select for the decimals a currency has, 0 to 4 (Bảng 4.13a row 3). */
const toDecimalChoice = (decimals: number): ICurrencyFormValues['decimals'] =>
  CURRENCY_DECIMAL_CHOICES.find((choice) => Number(choice) === decimals) ?? '0';

/** "Thêm loại tiền": empty, not the base currency, two decimals as most currencies have. */
const EMPTY_VALUES: ICurrencyFormValues = { code: '', name: '', decimals: '2', isBase: false };

export const toCurrencyFormValues = (currency: ICurrency | null): ICurrencyFormValues =>
  currency
    ? {
        code: currency.code,
        name: currency.name,
        decimals: toDecimalChoice(currency.decimals),
        isBase: currency.isBase,
      }
    : EMPTY_VALUES;

/** The form of either dialog, checked by Bảng 4.13a before anything is sent. */
export const useCurrencyForm = (currency: ICurrency | null) =>
  useForm<ICurrencyFormValues, unknown, ICreateCurrencyInput>({
    resolver: zodResolver(currencyFormSchema),
    defaultValues: toCurrencyFormValues(currency),
  });
