import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { refreshAfterWrite } from '@/lib';

import { createCashFlowMapping, deleteCashFlowMapping, updateCashFlowMapping } from './api';
import {
  cashFlowMappingChoicesOptions,
  cashFlowMappingKeys,
  cashFlowMappingListOptions,
} from './queries';
import { cashFlowMappingPageSearchParams, toMappingQuery } from './search-params';

import type { ICashFlowMapping } from '@finny/shared';

export const useMappingPageParams = () => useQueryStates(cashFlowMappingPageSearchParams);

export const useCashFlowMappingListQuery = () =>
  useQuery(cashFlowMappingListOptions(toMappingQuery(useMappingPageParams()[0])));

export const useCashFlowMappingChoicesQuery = () => useQuery(cashFlowMappingChoicesOptions());

/**
 * A write on the mapping, then the rows read again before `onDone` runs. `onDone` lives here, not
 * in `mutate`: TanStack drops the callbacks of `mutate` once its component is gone.
 */
const useMappingWrite = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onDone: (data: TData) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (data) => {
      await refreshAfterWrite(queryClient, [cashFlowMappingKeys.all]);
      onDone(data);
    },
  });
};

export const useCreateMappingMutation = (onDone: (saved: ICashFlowMapping) => void) =>
  useMappingWrite(createCashFlowMapping, onDone);

export const useUpdateMappingMutation = (onDone: (saved: ICashFlowMapping) => void) =>
  useMappingWrite(updateCashFlowMapping, onDone);

export const useDeleteMappingMutation = (onDone: () => void) =>
  useMappingWrite(deleteCashFlowMapping, onDone);
