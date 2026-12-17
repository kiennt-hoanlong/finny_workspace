import { queryOptions } from '@tanstack/react-query';

import {
  getCompanies,
  getCompanyById,
  getCompanyCreateOptions,
  getCompanyDeactivationPreview,
  getCompanyEditOptions,
  getCompanyHistory,
  getCompanyListActions,
} from './api';

import type { ECompanyStatus } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

export const companyKeys = {
  all: ['companies'] as const,
  lists: () => [...companyKeys.all, 'list'] as const,
  list: (page: number, status: ECompanyStatus | null) =>
    [...companyKeys.lists(), page, status] as const,
  actions: () => [...companyKeys.all, 'actions'] as const,
  createOptions: () => [...companyKeys.all, 'create-options'] as const,
  detail: (id: string) => [...companyKeys.all, 'detail', id] as const,
  editOptions: (id: string) => [...companyKeys.detail(id), 'edit-options'] as const,
  deactivationPreview: (id: string) => [...companyKeys.detail(id), 'deactivation-preview'] as const,
  histories: (id: string) => [...companyKeys.detail(id), 'history'] as const,
  history: (id: string, range: IHistoryRange) => [...companyKeys.histories(id), range] as const,
};

export const companyListOptions = (page: number, status: ECompanyStatus | null) =>
  queryOptions({
    queryKey: companyKeys.list(page, status),
    queryFn: async () => getCompanies(page, status),
  });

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

/** Every write adds to the history: it is read again each time the tab shows. */
export const companyHistoryOptions = (id: string, range: IHistoryRange) =>
  queryOptions({
    queryKey: companyKeys.history(id, range),
    queryFn: async () => getCompanyHistory(id, range),
    staleTime: 0,
  });
