import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { authKeys, useSessionQuery } from '@/features/auth';

import {
  addCompanyEvidence,
  createCompany,
  deactivateCompany,
  getCompanyEvidenceFile,
  reactivateCompany,
  updateCompany,
} from './api';
import {
  companyCreateOptionsOptions,
  companyDeactivationPreviewOptions,
  companyDetailOptions,
  companyEditOptionsOptions,
  companyHistoryOptions,
  companyKeys,
  companyListActionsOptions,
  companyListOptions,
} from './queries';
import { companyListSearchParams } from './search-params';

import type { ICompanyDetail } from '@finny/shared';
import type { QueryClient } from '@tanstack/react-query';

import type { IHistoryRange } from '@/lib';

/** The list has one page while the design draws no pagination (fewer than 50 companies). */
const FIRST_PAGE = 1;

export const useCompanyListParams = () => useQueryStates(companyListSearchParams);

/** The list under the filters of the URL; the rows on screen stay while the next load. */
export const useCompaniesQuery = () => {
  const [filter] = useCompanyListParams();
  return useQuery({ ...companyListOptions(FIRST_PAGE, filter), placeholderData: keepPreviousData });
};

export const useCompanyListActionsQuery = () => useQuery(companyListActionsOptions);

export const useCompanyCreateOptionsQuery = () => useQuery(companyCreateOptionsOptions);

export const useCompanyQuery = (id: string) => useQuery(companyDetailOptions(id));

export const useCompanyEditOptionsQuery = (id: string) => useQuery(companyEditOptionsOptions(id));

export const useCompanyHistoryQuery = (id: string, range: IHistoryRange) =>
  useInfiniteQuery(companyHistoryOptions(id, range));

export const useCompanyDeactivationPreviewQuery = (id: string) =>
  useQuery(companyDeactivationPreviewOptions(id));

/**
 * A saved company is shown at once; the lists, its history, and the companies the top bar
 * switches between are read again.
 */
const showSaved = async (queryClient: QueryClient, saved: ICompanyDetail): Promise<void> => {
  queryClient.setQueryData(companyKeys.detail(saved.id), saved);
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: companyKeys.lists() }),
    queryClient.invalidateQueries({ queryKey: companyKeys.histories(saved.id) }),
    queryClient.invalidateQueries({ queryKey: authKeys.companies }),
  ]);
};

/**
 * The creator becomes an administrator of the new company without signing in again (FIN-01
 * QT-07 e): the session and the companies to switch to are read again.
 */
export const useCreateCompanyMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCompany,
    onSuccess: async (saved) => {
      await showSaved(queryClient, saved);
      await queryClient.invalidateQueries({ queryKey: authKeys.session });
    },
  });
};

/** A new name of the working company shows in the top bar: the session is read again. */
export const useUpdateCompanyMutation = () => {
  const queryClient = useQueryClient();
  const workingCompanyId = useSessionQuery().data?.activeCompany?.id;
  return useMutation({
    mutationFn: updateCompany,
    onSuccess: async (saved) => {
      await showSaved(queryClient, saved);
      if (saved.id !== workingCompanyId) return;
      await queryClient.invalidateQueries({ queryKey: authKeys.session });
    },
  });
};

export const useAddEvidenceMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addCompanyEvidence,
    onSuccess: async (saved) => showSaved(queryClient, saved),
  });
};

export const useDeactivateCompanyMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deactivateCompany,
    onSuccess: async (saved) => showSaved(queryClient, saved),
  });
};

/** From inside the company, the session no longer works in an inactive one: it is read again. */
export const useReactivateCompanyMutation = () => {
  const queryClient = useQueryClient();
  const workingCompanyId = useSessionQuery().data?.activeCompany?.id;
  return useMutation({
    mutationFn: reactivateCompany,
    onSuccess: async (saved) => {
      await showSaved(queryClient, saved);
      if (saved.id !== workingCompanyId) return;
      await queryClient.invalidateQueries({ queryKey: authKeys.session });
    },
  });
};

/** Fetches an evidence file when "Mở" asks for it: nothing is cached, each click reads it again. */
export const useEvidenceFileMutation = () => useMutation({ mutationFn: getCompanyEvidenceFile });
