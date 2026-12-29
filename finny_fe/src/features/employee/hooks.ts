import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';
import { useLocation } from 'react-router';

import { getFieldErrors } from '@/lib';

import {
  cancelRehire,
  cancelResignation,
  createEmployee,
  createPriorLeaver,
  deleteEmployee,
  getEmployeeFormOptions,
  revealEmployeeField,
  saveRehire,
  saveResignation,
  updateEmployee,
} from './api';
import {
  employeeDetailOptions,
  employeeFormOptionsOptions,
  employeeHistoryOptions,
  employeeKeys,
  employeeListActionsOptions,
  employeePageOptions,
} from './queries';
import { employeeNoticeStateSchema } from './schemas';
import { employeeListSearchParams, toEmployeeListQuery } from './search-params';

import type { IHistoryRange } from '@/lib';

export const useEmployeeListParams = () => useQueryStates(employeeListSearchParams);

/** The page the URL names; the previous page stays on screen while the next one loads. */
export const useEmployeePageQuery = () => {
  const [params] = useEmployeeListParams();
  return useQuery({
    ...employeePageOptions(toEmployeeListQuery(params)),
    placeholderData: keepPreviousData,
  });
};

export const useEmployeeListActionsQuery = () => useQuery(employeeListActionsOptions);

export const useEmployeeFormOptionsQuery = () => useQuery(employeeFormOptionsOptions);

/** The same, read at a click: a write of its own, which fails at once where a read would wait. */
export const useReadFormOptionsMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: getEmployeeFormOptions,
    onSuccess: (options) => queryClient.setQueryData(employeeKeys.formOptions(), options),
  });
};

export const useEmployeeQuery = (id: string) => useQuery(employeeDetailOptions(id));

export const useEmployeeHistoryQuery = (id: string, range: IHistoryRange) =>
  useInfiniteQuery(employeeHistoryOptions(id, range));

/** Every write changes the record, the lists and the history. */
const useEmployeeWrite = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
  });
};

export const useCreateEmployeeMutation = () => useEmployeeWrite(createEmployee);

export const useCreatePriorLeaverMutation = () => useEmployeeWrite(createPriorLeaver);

export const useUpdateEmployeeMutation = () => useEmployeeWrite(updateEmployee);

export const useSaveResignationMutation = () => useEmployeeWrite(saveResignation);

export const useCancelResignationMutation = () => useEmployeeWrite(cancelResignation);

export const useSaveRehireMutation = () => useEmployeeWrite(saveRehire);

export const useCancelRehireMutation = () => useEmployeeWrite(cancelRehire);

/**
 * The deleted record is not asked for again while its page is still open: a refetch would answer
 * 404 and unmount the page before it goes back to the list. Everything is marked stale instead. A
 * record that is refused for what uses it is read again: the page may not show that use yet.
 */
export const useDeleteEmployeeMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteEmployee,
    onSuccess: async () =>
      queryClient.invalidateQueries({ queryKey: employeeKeys.all, refetchType: 'none' }),
    onError: async (error) => {
      if (getFieldErrors(error).length > 0) {
        await queryClient.invalidateQueries({ queryKey: employeeKeys.all });
      }
    },
  });
};

/** "Hiện": the full number is kept by the card that asked, never in the cache. */
export const useRevealFieldMutation = () => useMutation({ mutationFn: revealEmployeeField });

/** The sentence the previous page sent along; history state is outside data, read through zod. */
export const useArrivalNotice = (): string | undefined => {
  const { state } = useLocation();
  const arrival = employeeNoticeStateSchema.safeParse(state);
  return arrival.success ? arrival.data.notice : undefined;
};
