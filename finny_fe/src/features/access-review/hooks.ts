import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { endReviewSession, getAccessReviewPrintout, recordAccessReviewPrint } from './api';
import {
  accessReviewFiltersOptions,
  accessReviewKeys,
  accessReviewOptions,
  reviewLoginAttemptsOptions,
  reviewSessionsOptions,
  sessionReviewFiltersOptions,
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
 * "In" (UC 4.12, step 5): gives what to print once the print is recorded. One that could not be
 * recorded does not happen, and rows that could not be read leave nothing to record.
 */
export const usePrintAccessReviewMutation = () =>
  useMutation({
    mutationFn: async (filter: IAccessReviewQuery) => {
      const printout = await getAccessReviewPrintout(filter);
      await recordAccessReviewPrint(filter);
      return printout;
    },
  });

/** Tab, page and filters of the "Phiên đăng nhập" page, kept in the URL. */
export const useSessionsParams = () => useQueryStates(sessionsSearchParams);

/**
 * The person the sessions are filtered by, for the toolbar and the list alike. A `userId` of the
 * URL that is nobody the viewer may choose counts as no filter, so while the URL has one and the
 * people are not loaded (`isAwaitingUsers`), what to list is not known yet.
 */
export const useSessionUserFilter = () => {
  const [{ userId }] = useSessionsParams();
  const usersQuery = useQuery(sessionReviewFiltersOptions);
  const users = usersQuery.data?.users;
  return {
    usersQuery,
    selectedUser: users?.find(({ id }) => id === userId),
    isAwaitingUsers: userId !== null && users === undefined,
  };
};

export const useReviewSessionsQuery = (
  query: ISessionReviewQuery,
  { isEnabled }: { isEnabled: boolean },
) =>
  useQuery({
    ...reviewSessionsOptions(query),
    enabled: isEnabled,
    placeholderData: keepPreviousData,
  });

export const useReviewLoginAttemptsQuery = (query: ILoginAttemptReviewQuery) =>
  useQuery({ ...reviewLoginAttemptsOptions(query), placeholderData: keepPreviousData });

/**
 * Ends one session (UC 4.12, luồng kết thúc phiên) and has the sessions read again, which nobody
 * waits for. After a failure too: the session may be over by now, or its end may have gone through
 * without an answer.
 */
export const useEndReviewSessionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (session: IReviewSession) => endReviewSession(session.id),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: accessReviewKeys.sessions() });
    },
  });
};
