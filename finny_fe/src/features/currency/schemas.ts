import { CURRENCY_CODE_PATTERN, CURRENCY_NAME_MAX_LENGTH, ECatalogStatus } from '@finny/shared';
import { z } from 'zod';

import { CURRENCY_DECIMAL_CHOICES } from './config';

import type { ICreateCurrencyInput, ICurrency } from '@finny/shared';

export const currencySchema = z.object({
  code: z.string(),
  name: z.string(),
  decimals: z.number(),
  isBase: z.boolean(),
  status: z.enum(ECatalogStatus),
  isUsed: z.boolean(),
  updatedAt: z.string(),
}) satisfies z.ZodType<ICurrency>;

export const currencyListSchema = z.array(currencySchema);

/** What the form holds while it is typed in: the decimals come from a select. */
export interface ICurrencyFormValues {
  code: string;
  name: string;
  decimals: (typeof CURRENCY_DECIMAL_CHOICES)[number];
  isBase: boolean;
}

/**
 * Bảng 4.13a. The messages are keys of the `currency` namespace, the sentences of 2e, 2f and of
 * FIN-01 mục 6 dòng 8. The code is not made upper case for the user (R02).
 */
export const currencyFormSchema = z.object({
  code: z.string().regex(CURRENCY_CODE_PATTERN, 'error.codePattern'),
  name: z
    .string()
    .trim()
    .min(1, 'error.nameRequired')
    .max(CURRENCY_NAME_MAX_LENGTH, 'error.nameTooLong'),
  decimals: z.enum(CURRENCY_DECIMAL_CHOICES).transform(Number),
  isBase: z.boolean(),
}) satisfies z.ZodType<ICreateCurrencyInput, ICurrencyFormValues>;
