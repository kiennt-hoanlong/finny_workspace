import { EMAIL_MAX_LENGTH } from '@finny/shared';

import { apiClient, emptyResponseSchema } from '@/lib';

import {
  accessReviewFiltersSchema,
  accessReviewPageSchema,
  accessReviewPrintoutSchema,
  reviewLoginAttemptPageSchema,
  reviewSessionPageSchema,
  sessionReviewFiltersSchema,
} from './schemas';

import type {
  IAccessReviewFilters,
  IAccessReviewPrintout,
  IAccessReviewQuery,
  IAccessReviewRow,
  ILoginAttemptReviewQuery,
  IReviewLoginAttempt,
  IReviewSession,
  ISessionReviewFilters,
  ISessionReviewQuery,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

/**
 * The query string of a list. A value left out is not sent, so the backend default applies. A
 * page edited by hand in the URL falls back to page 1.
 */
type TQueryValue = string | number | boolean | undefined;

const toQueryString = <
  TQuery extends { page?: number } & Partial<Record<keyof TQuery, TQueryValue>>,
>({
  page,
  ...filters
}: TQuery): string => {
  const query = new URLSearchParams();
  const params: Record<string, TQueryValue> = {
    ...filters,
    page: page !== undefined && Number.isInteger(page) && page > 1 ? page : 1,
  };
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) query.set(key, String(value));
  });
  return `?${query.toString()}`;
};

export const getAccessReview = async (
  query: IAccessReviewQuery,
): Promise<IPaginatedResponse<IAccessReviewRow>> =>
  apiClient(`/access-review${toQueryString(query)}`, accessReviewPageSchema);

export const getAccessReviewFilters = async (): Promise<IAccessReviewFilters> =>
  apiClient('/access-review/filters', accessReviewFiltersSchema);

/** What "In" prints: every row the search and the filters keep. The `page` sent changes nothing. */
export const getAccessReviewPrintout = async (
  filter: IAccessReviewQuery,
): Promise<IAccessReviewPrintout> =>
  apiClient(`/access-review/printout${toQueryString(filter)}`, accessReviewPrintoutSchema);

/** Records one print of the review with the filters in use (UC 4.12, step 5). */
export const recordAccessReviewPrint = async (filter: IAccessReviewQuery): Promise<void> =>
  apiClient('/access-review/prints', emptyResponseSchema, {
    method: 'POST',
    body: JSON.stringify(filter),
  });

export const getReviewSessions = async (
  query: ISessionReviewQuery,
): Promise<IPaginatedResponse<IReviewSession>> =>
  apiClient(`/access-review/sessions${toQueryString(query)}`, reviewSessionPageSchema);

/** Everyone whose sessions the viewer sees, for the user filter. */
export const getSessionReviewFilters = async (): Promise<ISessionReviewFilters> =>
  apiClient('/access-review/sessions/filters', sessionReviewFiltersSchema);

export const endReviewSession = async (id: string): Promise<void> =>
  apiClient(`/access-review/sessions/${encodeURIComponent(id)}/end`, emptyResponseSchema, {
    method: 'POST',
    body: '{}',
  });

export const getReviewLoginAttempts = async (
  query: ILoginAttemptReviewQuery,
): Promise<IPaginatedResponse<IReviewLoginAttempt>> =>
  apiClient(
    `/access-review/login-attempts${toQueryString({
      ...query,
      email: query.email?.slice(0, EMAIL_MAX_LENGTH),
    })}`,
    reviewLoginAttemptPageSchema,
  );
