import { EMAIL_MAX_LENGTH } from '@finny/shared';

import {
  apiClient,
  composeConfirmPasswordHeaders,
  composeHistoryQuery,
  emptyResponseSchema,
  recordHistoryPageSchema,
} from '@/lib';

import {
  createdUserSchema,
  temporaryPasswordIssueSchema,
  userDetailSchema,
  userListFiltersSchema,
  userLockResultSchema,
  userPageSchema,
} from './schemas';

import type {
  ICreatedUser,
  ICreateUserInput,
  IRecordHistoryEntry,
  ITemporaryPasswordIssue,
  IUserDetail,
  IUserListFilters,
  IUserListItem,
  IUserListQuery,
  IUserLockResult,
} from '@finny/shared';

import type { IHistoryPage, IHistoryRange, IPaginatedResponse } from '@/lib';

import type { IUpdateUserVariables } from './types';

/** The longest thing worth searching for is an email. */
export const USER_SEARCH_MAX_LENGTH = EMAIL_MAX_LENGTH;

/**
 * The query string of the list. A value left out is not sent, so the backend default applies. The
 * filter comes from the URL: a hand-edited page or search text is kept inside what the backend
 * accepts.
 */
const toQueryString = ({ page, q, ...filters }: IUserListQuery): string => {
  const query = new URLSearchParams();
  const params = {
    ...filters,
    page: page !== undefined && Number.isInteger(page) && page > 1 ? page : 1,
    q: q?.trim().slice(0, USER_SEARCH_MAX_LENGTH),
  };
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  return `?${query.toString()}`;
};

const userPath = (id: string): string => `/users/${encodeURIComponent(id)}`;

export const getUsers = async (
  filter: IUserListQuery,
): Promise<IPaginatedResponse<IUserListItem>> =>
  apiClient(`/users${toQueryString(filter)}`, userPageSchema);

export const getUserFilters = async (): Promise<IUserListFilters> =>
  apiClient('/users/filters', userListFiltersSchema);

export const getUserById = async (id: string): Promise<IUserDetail> =>
  apiClient(userPath(id), userDetailSchema);

/** "Lịch sử thay đổi" of the account (FIN-01 UC 4.5 step 7), newest first. */
export const getUserHistory = async (
  id: string,
  range: IHistoryRange,
  page: IHistoryPage,
): Promise<IPaginatedResponse<IRecordHistoryEntry>> =>
  apiClient(`${userPath(id)}/history?${composeHistoryQuery(range, page)}`, recordHistoryPageSchema);

/**
 * The account that already uses `email` (FIN-01 UC 4.4, 3c), or `null` when the list of the
 * working company does not show it.
 */
export const findUserByEmail = async (email: string): Promise<IUserListItem | null> => {
  const wanted = email.trim().toLowerCase();
  const { items } = await getUsers({ q: wanted });
  return items.find((user) => user.email.toLowerCase() === wanted) ?? null;
};

export const createUser = async (input: ICreateUserInput): Promise<ICreatedUser> =>
  apiClient('/users', createdUserSchema, { method: 'POST', body: JSON.stringify(input) });

/** `password`: the caller's own, asked for when the email of someone else changes (QT-03b). */
export const updateUser = async (
  { id, input }: IUpdateUserVariables,
  password?: string,
): Promise<IUserDetail> =>
  apiClient(userPath(id), userDetailSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
    headers: password === undefined ? undefined : composeConfirmPasswordHeaders(password),
  });

export const reissueTemporaryPassword = async (
  id: string,
  password: string,
): Promise<ITemporaryPasswordIssue> =>
  apiClient(`${userPath(id)}/temporary-password`, temporaryPasswordIssueSchema, {
    method: 'POST',
    body: '{}',
    headers: composeConfirmPasswordHeaders(password),
  });

export const lockUser = async (id: string): Promise<IUserLockResult> =>
  apiClient(`${userPath(id)}/lock`, userLockResultSchema, { method: 'POST', body: '{}' });

export const unlockUser = async (id: string, password: string): Promise<ITemporaryPasswordIssue> =>
  apiClient(`${userPath(id)}/unlock`, temporaryPasswordIssueSchema, {
    method: 'POST',
    body: '{}',
    headers: composeConfirmPasswordHeaders(password),
  });

/** Lifts every temporary lock of the account's email, at every IP. */
export const removeTemporaryLock = async (id: string): Promise<void> =>
  apiClient(`${userPath(id)}/temporary-lock`, emptyResponseSchema, { method: 'DELETE' });

export const emergencyLockUser = async (id: string, password: string): Promise<IUserLockResult> =>
  apiClient(`${userPath(id)}/emergency-lock`, userLockResultSchema, {
    method: 'POST',
    body: '{}',
    headers: composeConfirmPasswordHeaders(password),
  });
