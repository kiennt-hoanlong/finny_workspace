import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { useToast } from '@mindra-ui';

import {
  checkDepartmentDeactivation,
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
import { useDepartmentRemovedText } from './use-department-removed-text';

import type { IDepartment, IDepartmentSaved, IDepartmentTreeRow } from '@finny/shared';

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

const SERVER_FAILURE = 500;

/** Every write changes the tree, and the lists a form chooses from. */
const useDepartmentWrite = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  onError?: (error: unknown) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: departmentKeys.all }),
    onError,
  });
};

/**
 * A button refused by the backend may stand on what someone else changed meanwhile: the tree is read
 * again, and the buttons follow. Not after a lost connection, which would lose the tree on screen
 * too, nor after the save of a form, which keeps what was typed.
 */
const useReadAgainOnRefusal = () => {
  const queryClient = useQueryClient();
  return (error: unknown): void => {
    if (!isApiError(error) || error.status >= SERVER_FAILURE) return;
    void queryClient.invalidateQueries({ queryKey: departmentKeys.all });
  };
};

export const useCreateDepartmentMutation = () => useDepartmentWrite(createDepartment);

export const useUpdateDepartmentMutation = () => useDepartmentWrite(updateDepartment);

/** The check changes nothing. */
export const useCheckDeactivationMutation = () =>
  useMutation({ mutationFn: checkDepartmentDeactivation, onError: useReadAgainOnRefusal() });

export const useDeactivateDepartmentMutation = () =>
  useDepartmentWrite(deactivateDepartment, useReadAgainOnRefusal());

export const useReactivateDepartmentMutation = () =>
  useDepartmentWrite(reactivateDepartment, useReadAgainOnRefusal());

export const useDeleteDepartmentMutation = () =>
  useDepartmentWrite(deleteDepartment, useReadAgainOnRefusal());

/** The toast after a write: green with the code of the department, red for a refusal. */
export const useDepartmentToast = () => {
  const { t } = useTranslation(['department', 'common']);
  const { t: tDepartment } = useTranslation('department');
  const { showToast } = useToast();
  const removedText = useDepartmentRemovedText();
  return {
    showDone: (key: string, { code }: Pick<IDepartment, 'code'>): void =>
      showToast(t(key, { ns: 'department', code })),
    // 3e: the administrators are named only once they were told.
    showSaved: ({ code, isHeadWithoutRoleReported }: IDepartmentSaved): void =>
      showToast(
        tDepartment('toast.saved', { code }),
        'success',
        isHeadWithoutRoleReported ? tDepartment('toast.headWithoutRole') : undefined,
      ),
    showRefusal: (error: unknown): void => {
      // 5c: the employees and the head on a line each.
      const [staff, head] = describeStaffLeft(error, tDepartment);
      if (staff) {
        showToast(staff, 'destructive', head);
        return;
      }
      const { key, ns, parent } = getDepartmentRefusalText(error);
      showToast(removedText(error) ?? t(key, { ns, parent }), 'destructive');
    },
  };
};
