import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { endReviewSession, recordAccessReviewPrint } from './api';
import {
  accessReviewFiltersOptions,
  accessReviewKeys,
  accessReviewOptions,
  reviewLoginAttemptsOptions,
  reviewSessionsOptions,
} from './queries';
import { accessReviewSearchParams, sessionsSearchParams } from './search-params';

import type {
  IAccessReviewQuery,
  ILoginAttemptReviewQuery,
  IReviewSession,
  ISessionReviewQuery,
} from '@finny/shared';

/** Filters and page of "Rà soát quyền", kept in the URL. */
export const useAccessReviewParams = () => useQueryStates(accessReviewSearchParams);

/** The previous page stays on screen while the next one loads, so the table does not flash empty. */
export const useAccessReviewQuery = (query: IAccessReviewQuery) =>
  useQuery({ ...accessReviewOptions(query), placeholderData: keepPreviousData });

export const useAccessReviewFiltersQuery = () => useQuery(accessReviewFiltersOptions);

/**
 * "In" (UC 4.12, step 5): the print is recorded first, and the browser prints only once it is.
 * A print that could not be recorded does not happen.
 */
export const usePrintAccessReviewMutation = () =>
  useMutation({
    mutationFn: recordAccessReviewPrint,
    onSuccess: () => window.print(),
  });

/** Tab, page and filters of the "Phiên đăng nhập" page, kept in the URL. */
export const useSessionsParams = () => useQueryStates(sessionsSearchParams);

export const useReviewSessionsQuery = (query: ISessionReviewQuery) =>
  useQuery({ ...reviewSessionsOptions(query), placeholderData: keepPreviousData });

export const useReviewLoginAttemptsQuery = (query: ILoginAttemptReviewQuery) =>
  useQuery({ ...reviewLoginAttemptsOptions(query), placeholderData: keepPreviousData });

/** Ends one session (UC 4.12, luồng kết thúc phiên), then reads the sessions again. */
export const useEndReviewSessionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (session: IReviewSession) => endReviewSession(session.id),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: accessReviewKeys.sessions() }),
  });
};
