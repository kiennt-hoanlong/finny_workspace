import { queryOptions } from '@tanstack/react-query';

import {
  getCompanies,
  getCompanyById,
  getCompanyCreateOptions,
  getCompanyDeactivationPreview,
  getCompanyEditOptions,
  getCompanyListActions,
} from './api';

export const companyKeys = {
  all: ['companies'] as const,
  lists: () => [...companyKeys.all, 'list'] as const,
  list: (page: number) => [...companyKeys.lists(), page] as const,
  actions: () => [...companyKeys.all, 'actions'] as const,
  createOptions: () => [...companyKeys.all, 'create-options'] as const,
  detail: (id: string) => [...companyKeys.all, 'detail', id] as const,
  editOptions: (id: string) => [...companyKeys.detail(id), 'edit-options'] as const,
  deactivationPreview: (id: string) => [...companyKeys.detail(id), 'deactivation-preview'] as const,
};

export const companyListOptions = (page: number) =>
  queryOptions({ queryKey: companyKeys.list(page), queryFn: async () => getCompanies(page) });

export const companyListActionsOptions = queryOptions({
  queryKey: companyKeys.actions(),
  queryFn: getCompanyListActions,
});

/** What a form chooses from changes with other screens: read again each time a form opens. */
export const companyCreateOptionsOptions = queryOptions({
  queryKey: companyKeys.createOptions(),
  queryFn: getCompanyCreateOptions,
  staleTime: 0,
});

export const companyDetailOptions = (id: string) =>
  queryOptions({ queryKey: companyKeys.detail(id), queryFn: async () => getCompanyById(id) });

export const companyEditOptionsOptions = (id: string) =>
  queryOptions({
    queryKey: companyKeys.editOptions(id),
    queryFn: async () => getCompanyEditOptions(id),
    staleTime: 0,
  });

/** Sessions change all the time: the count is read again each time the question is asked. */
export const companyDeactivationPreviewOptions = (id: string) =>
  queryOptions({
    queryKey: companyKeys.deactivationPreview(id),
    queryFn: async () => getCompanyDeactivationPreview(id),
    staleTime: 0,
  });
