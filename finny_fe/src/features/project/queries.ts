import { queryOptions } from '@tanstack/react-query';

import { getProject, getProjectFormOptions, getProjects } from './api';

export const projectKeys = {
  all: ['projects'] as const,
  list: () => [...projectKeys.all, 'list'] as const,
  detail: (id: string) => [...projectKeys.all, 'detail', id] as const,
  formOptions: () => [...projectKeys.all, 'form-options'] as const,
};

/** Every project of the company: the list filters, searches and pages them in the browser. */
export const projectListOptions = () =>
  queryOptions({
    queryKey: projectKeys.list(),
    queryFn: async ({ signal }) => getProjects(signal),
  });

export const projectDetailOptions = (id: string) =>
  queryOptions({
    queryKey: projectKeys.detail(id),
    queryFn: async ({ signal }) => getProject(id, signal),
  });

/** Read each time a form opens: customers, users and cost types change elsewhere. */
export const projectFormOptions = () =>
  queryOptions({
    queryKey: projectKeys.formOptions(),
    queryFn: async ({ signal }) => getProjectFormOptions(signal),
    staleTime: 0,
  });
