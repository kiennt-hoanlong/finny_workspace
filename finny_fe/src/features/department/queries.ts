import { queryOptions } from '@tanstack/react-query';

import {
  getDepartmentCreateOptions,
  getDepartmentEditOptions,
  getDepartmentHistory,
  getDepartmentTree,
} from './api';

export const departmentKeys = {
  all: ['departments'] as const,
  tree: () => [...departmentKeys.all, 'tree'] as const,
  createOptions: () => [...departmentKeys.all, 'create-options'] as const,
  detail: (id: string) => [...departmentKeys.all, 'detail', id] as const,
  editOptions: (id: string) => [...departmentKeys.detail(id), 'edit-options'] as const,
  history: (id: string) => [...departmentKeys.detail(id), 'history'] as const,
};

export const departmentTreeOptions = queryOptions({
  queryKey: departmentKeys.tree(),
  queryFn: getDepartmentTree,
});

/** Who may head a department changes with other screens: read again each time a form opens. */
export const departmentCreateOptionsOptions = queryOptions({
  queryKey: departmentKeys.createOptions(),
  queryFn: getDepartmentCreateOptions,
  staleTime: 0,
});

export const departmentEditOptionsOptions = (id: string) =>
  queryOptions({
    queryKey: departmentKeys.editOptions(id),
    queryFn: async () => getDepartmentEditOptions(id),
    staleTime: 0,
  });

export const departmentHistoryOptions = (id: string) =>
  queryOptions({
    queryKey: departmentKeys.history(id),
    queryFn: async () => getDepartmentHistory(id),
    staleTime: 0,
  });
