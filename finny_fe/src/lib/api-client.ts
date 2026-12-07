import { BACKEND_PROXY_PATH, BFF_AUTH_ENDPOINTS } from '@/features/auth/config';

import { readResponse, withJsonHeaders } from './http';

const send = async (url: string, init?: RequestInit): Promise<Response> =>
  fetch(url, { ...init, headers: withJsonHeaders(init), credentials: 'same-origin' });

let refreshInFlight: Promise<boolean> | null = null;

const requestRefresh = async (): Promise<boolean> =>
  (await send(BFF_AUTH_ENDPOINTS.refresh, { method: 'POST', body: '{}' })).ok;

/** Tabs share the cookies, so they take turns (Web Locks, where the browser has it). */
const requestRefreshExclusively = async (): Promise<boolean> =>
  'locks' in navigator ? navigator.locks.request('auth-refresh', requestRefresh) : requestRefresh();

/** One refresh at a time: refresh tokens are single-use, so concurrent 401s share one rotation. */
const refreshSession = async (): Promise<boolean> => {
  refreshInFlight ??= requestRefreshExclusively()
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
};

/** Browser → this app's own server (login, logout). No refresh-and-retry. */
export const bffClient = async <TResponse>(url: string, init?: RequestInit): Promise<TResponse> =>
  readResponse<TResponse>(await send(url, init));

/**
 * Browser → backend, through the same-origin pass-through (`/api/backend/*`), which adds the
 * `Authorization: Bearer` header from the httpOnly cookie. On 401 it refreshes the session
 * once and retries, so an expired access token is invisible to callers.
 */
export const apiClient = async <TResponse>(
  path: string,
  init?: RequestInit,
): Promise<TResponse> => {
  const url = `${BACKEND_PROXY_PATH}${path}`;
  let response = await send(url, init);
  if (response.status === 401 && (await refreshSession())) response = await send(url, init);
  return readResponse<TResponse>(response);
};
