import { apiClient, bffClient } from '@/lib/api-client';

import { AUTH_ENDPOINTS, BFF_AUTH_ENDPOINTS } from './config';

import type { TLoginInput } from './schemas';
import type { IAuthUser, ILoginResponse } from './types';

/** Browser → this app's server, which logs in at the backend and sets httpOnly cookies. */
export const login = async (input: TLoginInput): Promise<ILoginResponse> =>
  bffClient(BFF_AUTH_ENDPOINTS.login, { method: 'POST', body: JSON.stringify(input) });

export const logout = async (): Promise<void> =>
  bffClient(BFF_AUTH_ENDPOINTS.logout, { method: 'POST', body: '{}' });

/**
 * Who is signed in, according to the backend (GET /auth/me). `apiClient` refreshes an expired
 * session first. Fails closed: a 401 or an unreachable backend both mean "no user".
 */
export const getSessionUser = async (): Promise<IAuthUser | null> =>
  apiClient<IAuthUser>(AUTH_ENDPOINTS.me).catch(() => null);
