import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import {
  createDepartment,
  deactivateDepartment,
  deleteDepartment,
  reactivateDepartment,
  updateDepartment,
} from './api';
import { SELECTED_DEPARTMENT_PARAM } from './config';
import { getDepartmentRefusalText } from './format';
import {
  departmentCreateOptionsOptions,
  departmentEditOptionsOptions,
  departmentHistoryOptions,
  departmentKeys,
  departmentTreeOptions,
} from './queries';
import { departmentPageSearchParams } from './search-params';
import { describeStaffLeft } from './staff-refusal';

import type { IDepartment, IDepartmentTreeRow } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

export const useDepartmentTreeQuery = () => useQuery(departmentTreeOptions);

export const useDepartmentCreateOptionsQuery = () => useQuery(departmentCreateOptionsOptions);

export const useDepartmentEditOptionsQuery = (id: string) =>
  useQuery(departmentEditOptionsOptions(id));

export const useDepartmentHistoryQuery = (id: string, range: IHistoryRange) =>
  useInfiniteQuery(departmentHistoryOptions(id, range));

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

export const useReactivateDepartmentMutation = () => useDepartmentWrite(reactivateDepartment);

export const useDeleteDepartmentMutation = () => useDepartmentWrite(deleteDepartment);

/** The toast after a write: green with the code of the department, red for a refusal. */
export const useDepartmentToast = () => {
  const { t } = useTranslation(['department', 'common']);
  const { t: tDepartment } = useTranslation('department');
  const { showToast } = useToast();
  return {
    showDone: (key: string, { code }: Pick<IDepartment, 'code'>): void =>
      showToast(t(key, { ns: 'department', code })),
    showRefusal: (error: unknown): void => {
      // 5c: the employees and the head on a line each.
      const [staff, head] = describeStaffLeft(error, tDepartment);
      if (staff) {
        showToast(staff, 'destructive', head);
        return;
      }
      const { key, ns, parent } = getDepartmentRefusalText(error);
      showToast(t(key, { ns, parent }), 'destructive');
    },
  };
};

/** "Ngừng dùng" and "Dùng lại" act at once on the selected row (UC 4.7, step 5). */
export const useDepartmentStatusWrites = () => {
  const deactivate = useDeactivateDepartmentMutation();
  const reactivate = useReactivateDepartmentMutation();
  const { showDone, showRefusal } = useDepartmentToast();
  return {
    isPending: deactivate.isPending || reactivate.isPending,
    deactivate: (department: IDepartment): void =>
      deactivate.mutate(department.id, {
        onSuccess: () => showDone('toast.deactivated', department),
        onError: showRefusal,
      }),
    reactivate: (department: IDepartment): void =>
      reactivate.mutate(department.id, {
        onSuccess: () => showDone('toast.reactivated', department),
        onError: showRefusal,
      }),
  };
};
