import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { createDepartment, deactivateDepartment, deleteDepartment, updateDepartment } from './api';
import { SELECTED_DEPARTMENT_PARAM } from './config';
import {
  departmentCreateOptionsOptions,
  departmentEditOptionsOptions,
  departmentHistoryOptions,
  departmentKeys,
  departmentTreeOptions,
} from './queries';
import { departmentPageSearchParams } from './search-params';

import type { IDepartmentTreeRow } from '@finny/shared';

export const useDepartmentTreeQuery = () => useQuery(departmentTreeOptions);

export const useDepartmentCreateOptionsQuery = () => useQuery(departmentCreateOptionsOptions);

export const useDepartmentEditOptionsQuery = (id: string) =>
  useQuery(departmentEditOptionsOptions(id));

export const useDepartmentHistoryQuery = (id: string) => useQuery(departmentHistoryOptions(id));

/**
 * The row the buttons act on, kept in the URL so a link opens the page with it selected. An id
 * that is not on the tree selects nothing.
 */
export const useSelectedDepartment = (rows: readonly IDepartmentTreeRow[]) => {
  const [params, setParams] = useQueryStates(departmentPageSearchParams);
  const selectedId = params[SELECTED_DEPARTMENT_PARAM];
  const select = (id: string | null): void => {
    void setParams({ [SELECTED_DEPARTMENT_PARAM]: id });
  };
  return { selected: rows.find(({ id }) => id === selectedId), select };
};

/** Every write changes the tree, and the lists a form chooses from. */
const useDepartmentWrite = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: departmentKeys.all }),
  });
};

export const useCreateDepartmentMutation = () => useDepartmentWrite(createDepartment);

export const useUpdateDepartmentMutation = () => useDepartmentWrite(updateDepartment);

export const useDeactivateDepartmentMutation = () => useDepartmentWrite(deactivateDepartment);

export const useDeleteDepartmentMutation = () => useDepartmentWrite(deleteDepartment);
