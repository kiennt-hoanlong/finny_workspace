import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { accountingLookupKeys } from '@/features/journal';

import {
  changeProjectStatus,
  changeSubItemStatus,
  createProject,
  createSubItem,
  deleteProject,
  deleteSubItem,
  updateProject,
  updateSubItem,
} from './api';
import { PROJECT_PARAMS } from './config';
import { getStatusFilterAfter } from './project-view';
import {
  projectDetailOptions,
  projectFormOptions,
  projectKeys,
  projectListOptions,
} from './queries';
import { projectPageSearchParams } from './search-params';

import type { EProjectStatus, IProject, IProjectSubItem } from '@finny/shared';

import type { IProjectFilter } from './project-view';

export const useProjectListQuery = () => useQuery(projectListOptions());

export const useProjectQuery = (id: string) => useQuery(projectDetailOptions(id));

export const useProjectFormOptionsQuery = () => useQuery(projectFormOptions());

/** The filters, order, page and selected row of the list, kept in the URL (QT-93 a). */
export const useProjectPageParams = () => {
  const [params, setParams] = useQueryStates(projectPageSearchParams);
  const filter: IProjectFilter = {
    search: params[PROJECT_PARAMS.search],
    status: params[PROJECT_PARAMS.status],
    customer: params[PROJECT_PARAMS.customer],
  };
  // A new filter starts at page one.
  const setFilter = ({ search, status, customer }: Partial<IProjectFilter>): void => {
    void setParams({
      ...(search === undefined ? {} : { [PROJECT_PARAMS.search]: search }),
      ...(status === undefined ? {} : { [PROJECT_PARAMS.status]: status }),
      ...(customer === undefined ? {} : { [PROJECT_PARAMS.customer]: customer }),
      [PROJECT_PARAMS.page]: null,
    });
  };
  // The page is dropped so the list turns to the page of the row just written.
  const select = (id: string | null, changedTo?: EProjectStatus): void => {
    void setParams({
      [PROJECT_PARAMS.selected]: id,
      [PROJECT_PARAMS.status]: getStatusFilterAfter(filter.status, changedTo),
      [PROJECT_PARAMS.page]: null,
    });
  };
  return {
    params,
    setParams,
    filter,
    setFilter,
    selectedId: params[PROJECT_PARAMS.selected],
    select,
  };
};

const isSameKey = (key: readonly unknown[], other: readonly unknown[]): boolean =>
  key.length === other.length && key.every((part, index) => part === other[index]);

/**
 * A write on the projects, then the projects and the pickers of FIN-13 read again before `onDone`
 * runs. `onDone` lives here: TanStack drops the callbacks of `mutate` once its component is gone.
 */
const useProjectWrite = <TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onDone: (data: TData, variables: TVariables) => void,
  getGoneKey?: (variables: TVariables) => readonly unknown[],
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (data, variables) => {
      // A deleted project is not read again: it would only answer 404 while its page closes.
      const goneKey = getGoneKey?.(variables);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: projectKeys.all,
          predicate: ({ queryKey }) => !goneKey || !isSameKey(queryKey, goneKey),
        }),
        queryClient.invalidateQueries({ queryKey: accountingLookupKeys.all }),
      ]);
      onDone(data, variables);
    },
  });
};

export const useCreateProjectMutation = (onDone: (saved: IProject) => void) =>
  useProjectWrite(createProject, onDone);

export const useUpdateProjectMutation = (onDone: (saved: IProject) => void) =>
  useProjectWrite(updateProject, onDone);

export const useProjectStatusMutation = (onDone: (saved: IProject) => void) =>
  useProjectWrite(changeProjectStatus, onDone);

export const useDeleteProjectMutation = (onDone: () => void) =>
  useProjectWrite(deleteProject, onDone, (id: string) => projectKeys.detail(id));

export const useCreateSubItemMutation = (onDone: (saved: IProjectSubItem) => void) =>
  useProjectWrite(createSubItem, onDone);

export const useUpdateSubItemMutation = (onDone: (saved: IProjectSubItem) => void) =>
  useProjectWrite(updateSubItem, onDone);

export const useSubItemStatusMutation = (onDone: (saved: IProjectSubItem) => void) =>
  useProjectWrite(changeSubItemStatus, onDone);

export const useDeleteSubItemMutation = (onDone: () => void) =>
  useProjectWrite(deleteSubItem, onDone);
