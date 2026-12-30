import {
  ADMIN_LIST_PAGE_SIZE,
  ECompanyRole,
  ELoginAttemptResult,
  ELoginMethod,
  EReviewAccountStatus,
  ESessionState,
} from '@finny/shared';
import { parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

import { isRangeBackwards, parseAsIsoDay } from '@/lib';

import { SESSION_STATE_ALL, SESSIONS_TABS } from './config';

import type {
  IAccessReviewQuery,
  ILoginAttemptReviewQuery,
  ISessionReviewQuery,
} from '@finny/shared';
import type { inferParserType } from 'nuqs';

/**
 * URL state of "Rà soát quyền" (UC 4.12, step 2). The roles page links here with `role` and
 * `companyId`, so the list opens filtered.
 */
export const accessReviewSearchParams = {
  q: parseAsString.withDefault(''),
  companyId: parseAsString,
  role: parseAsStringLiteral(Object.values(ECompanyRole)),
  accountStatus: parseAsStringLiteral(Object.values(EReviewAccountStatus)),
  onlyAttention: parseAsBoolean.withDefault(false),
  page: parseAsInteger.withDefault(1),
};

export type TAccessReviewParams = inferParserType<typeof accessReviewSearchParams>;

/** The search and the filters of the review, as the list asks for them and as "In" records them. */
export const toAccessReviewFilter = ({
  q,
  companyId,
  role,
  accountStatus,
  onlyAttention,
}: TAccessReviewParams): IAccessReviewQuery => ({
  q: q.trim() || undefined,
  companyId: companyId ?? undefined,
  role: role ?? undefined,
  accountStatus: accountStatus ?? undefined,
  onlyAttention: onlyAttention || undefined,
});

export const toAccessReviewQuery = (params: TAccessReviewParams): IAccessReviewQuery => ({
  ...toAccessReviewFilter(params),
  page: params.page,
  limit: ADMIN_LIST_PAGE_SIZE,
});

/**
 * What to say of a review without a row, a key of `accessReview` (Bảng 3.8; 3a). "Nothing needs
 * attention" is no answer to a search: it would be said of a name nobody has.
 */
export const getEmptyReviewTextKey = (params: TAccessReviewParams) => {
  const { q, onlyAttention, ...filters } = toAccessReviewFilter(params);
  if (q) return 'review.noMatch';
  if (onlyAttention) return 'review.attention.empty';
  return Object.values(filters).some(Boolean) ? 'review.noMatch' : 'review.empty';
};

/**
 * URL state of the "Phiên đăng nhập" page: the tab, the page of its list and the filters of
 * each tab. Sessions open on the open ones (Bảng 3.8).
 */
export const sessionsSearchParams = {
  tab: parseAsStringLiteral(SESSIONS_TABS).withDefault('sessions'),
  page: parseAsInteger.withDefault(1),
  userId: parseAsString,
  state: parseAsStringLiteral([...Object.values(ESessionState), SESSION_STATE_ALL]).withDefault(
    ESessionState.Open,
  ),
  from: parseAsIsoDay,
  to: parseAsIsoDay,
  email: parseAsString.withDefault(''),
  method: parseAsStringLiteral(Object.values(ELoginMethod)),
  result: parseAsStringLiteral(Object.values(ELoginAttemptResult)),
};

export type TSessionsParams = inferParserType<typeof sessionsSearchParams>;

/** `userId` is that of a person the filter offers, which the one in the URL may not be. */
export const toSessionReviewQuery = (
  { state, page }: TSessionsParams,
  userId: string | undefined,
): ISessionReviewQuery => ({
  userId,
  state: state === SESSION_STATE_ALL ? undefined : state,
  page,
  limit: ADMIN_LIST_PAGE_SIZE,
});

/** Days of the date range are whole days in Vietnam time (UTC+7), as the books keep them. */
const VN_OFFSET = '+07:00';

/** A date range that runs backwards filters nothing (Bảng 3.8). */
export const toLoginAttemptQuery = ({
  from,
  to,
  email,
  method,
  result,
  page,
}: TSessionsParams): ILoginAttemptReviewQuery => {
  const hasDays = !isRangeBackwards({ from, to });
  return {
    from: hasDays && from ? `${from}T00:00:00.000${VN_OFFSET}` : undefined,
    to: hasDays && to ? `${to}T23:59:59.999${VN_OFFSET}` : undefined,
    email: email.trim() || undefined,
    method: method ?? undefined,
    result: result ?? undefined,
    page,
    limit: ADMIN_LIST_PAGE_SIZE,
  };
};
