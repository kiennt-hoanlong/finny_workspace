import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { refreshAfterWrite } from '@/lib';

import {
  createCurrency,
  deactivateCurrency,
  deleteCurrency,
  reactivateCurrency,
  updateCurrency,
} from './api';
import { SELECTED_CURRENCY_PARAM } from './config';
import { currencyKeys, currencyListOptions } from './queries';
import { currencyPageSearchParams } from './search-params';

import type { ICurrency } from '@finny/shared';

export const useCurrencyListQuery = () => useQuery(currencyListOptions());

/** The currency marked on the list after a write (QT-93 a, b), kept in the URL. */
export const useSelectedCurrency = () => {
  const [params, setParams] = useQueryStates(currencyPageSearchParams);
  const select = (code: string | null): void => {
    void setParams({ [SELECTED_CURRENCY_PARAM]: code });
  };
  return { selectedCode: params[SELECTED_CURRENCY_PARAM], select };
};

/**
 * A write on the currencies, then the list read again before `onDone` runs. `onDone` lives here,
 * not in `mutate`: TanStack drops the callbacks of `mutate` once its component is gone.
 */
const useCurrencyWrite = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onDone: (data: TData, variables: TVariables) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (data, variables) => {
      await refreshAfterWrite(queryClient, [currencyKeys.all]);
      onDone(data, variables);
    },
  });
};

export const useCreateCurrencyMutation = (onDone: (saved: ICurrency) => void) =>
  useCurrencyWrite(createCurrency, onDone);

export const useUpdateCurrencyMutation = (onDone: (saved: ICurrency) => void) =>
  useCurrencyWrite(updateCurrency, onDone);

export const useDeactivateCurrencyMutation = (onDone: () => void) =>
  useCurrencyWrite(deactivateCurrency, onDone);

export const useReactivateCurrencyMutation = (onDone: (saved: ICurrency) => void) =>
  useCurrencyWrite(reactivateCurrency, onDone);

export const useDeleteCurrencyMutation = (onDone: () => void) =>
  useCurrencyWrite(deleteCurrency, onDone);
