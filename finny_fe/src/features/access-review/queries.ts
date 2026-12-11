import { queryOptions } from '@tanstack/react-query';

import {
  getAccessReview,
  getAccessReviewFilters,
  getReviewLoginAttempts,
  getReviewSessions,
} from './api';

import type {
  IAccessReviewQuery,
  ILoginAttemptReviewQuery,
  ISessionReviewQuery,
} from '@finny/shared';

export const accessReviewKeys = {
  all: ['access-review'] as const,
  lists: () => [...accessReviewKeys.all, 'list'] as const,
  list: (query: IAccessReviewQuery) => [...accessReviewKeys.lists(), query] as const,
  filters: () => [...accessReviewKeys.all, 'filters'] as const,
  sessions: () => [...accessReviewKeys.all, 'sessions'] as const,
  sessionList: (query: ISessionReviewQuery) => [...accessReviewKeys.sessions(), query] as const,
  attempts: (query: ILoginAttemptReviewQuery) =>
    [...accessReviewKeys.all, 'login-attempts', query] as const,
};

export const accessReviewOptions = (query: IAccessReviewQuery) =>
  queryOptions({
    queryKey: accessReviewKeys.list(query),
    queryFn: async () => getAccessReview(query),
  });

export const accessReviewFiltersOptions = queryOptions({
  queryKey: accessReviewKeys.filters(),
  queryFn: getAccessReviewFilters,
});

export const reviewSessionsOptions = (query: ISessionReviewQuery) =>
  queryOptions({
    queryKey: accessReviewKeys.sessionList(query),
    queryFn: async () => getReviewSessions(query),
  });

export const reviewLoginAttemptsOptions = (query: ILoginAttemptReviewQuery) =>
  queryOptions({
    queryKey: accessReviewKeys.attempts(query),
    queryFn: async () => getReviewLoginAttempts(query),
  });
