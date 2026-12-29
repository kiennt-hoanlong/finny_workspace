import { apiClient, emptyResponseSchema } from '@/lib';

import { currencyListSchema, currencySchema } from './schemas';

import type { ICreateCurrencyInput, ICurrency } from '@finny/shared';

import type { ICurrencyActionVariables, IUpdateCurrencyVariables } from './types';

const CURRENCIES = '/currencies';

const currencyPath = (code: string): string => `${CURRENCIES}/${encodeURIComponent(code)}`;

/** Every currency of the group, VND first then by code (UC 4.13 bước 1). */
export const getCurrencies = async (signal?: AbortSignal): Promise<ICurrency[]> =>
  apiClient(CURRENCIES, currencyListSchema, { signal });

export const createCurrency = async (input: ICreateCurrencyInput): Promise<ICurrency> =>
  apiClient(CURRENCIES, currencySchema, { method: 'POST', body: JSON.stringify(input) });

export const updateCurrency = async ({
  code,
  input,
}: IUpdateCurrencyVariables): Promise<ICurrency> =>
  apiClient(currencyPath(code), currencySchema, { method: 'PATCH', body: JSON.stringify(input) });

export const deactivateCurrency = async ({
  code,
  expectedUpdatedAt,
}: ICurrencyActionVariables): Promise<ICurrency> =>
  apiClient(`${currencyPath(code)}/deactivate`, currencySchema, {
    method: 'POST',
    body: JSON.stringify({ expectedUpdatedAt }),
  });

export const reactivateCurrency = async ({
  code,
  expectedUpdatedAt,
}: ICurrencyActionVariables): Promise<ICurrency> =>
  apiClient(`${currencyPath(code)}/reactivate`, currencySchema, {
    method: 'POST',
    body: JSON.stringify({ expectedUpdatedAt }),
  });

export const deleteCurrency = async ({
  code,
  expectedUpdatedAt,
}: ICurrencyActionVariables): Promise<void> => {
  const search = new URLSearchParams({ expectedUpdatedAt });
  return apiClient(`${currencyPath(code)}?${search.toString()}`, emptyResponseSchema, {
    method: 'DELETE',
  });
};
