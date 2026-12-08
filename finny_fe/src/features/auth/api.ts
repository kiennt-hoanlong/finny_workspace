import {
  apiClient,
  AUTH_ENDPOINTS,
  BFF_AUTH_ENDPOINTS,
  bffClient,
  emptyResponseSchema,
} from '@/lib';

import { authUserSchema, loginResponseSchema } from './schemas';

import type { TLoginInput } from './schemas';
import type { ILoginResponse, TAuthUser } from './types';

/** Browser → this app's server, which logs in at the backend and sets httpOnly cookies. */
export const login = async (input: TLoginInput): Promise<ILoginResponse> =>
  bffClient(BFF_AUTH_ENDPOINTS.login, loginResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const logout = async (): Promise<void> =>
  bffClient(BFF_AUTH_ENDPOINTS.logout, emptyResponseSchema, { method: 'POST', body: '{}' });

/**
 * Who is signed in, according to the backend (GET /auth/me). `apiClient` refreshes an expired
 * session first. Fails closed: a 401 or an unreachable backend both mean "no user".
 */
export const getSessionUser = async (): Promise<TAuthUser | null> =>
  apiClient(AUTH_ENDPOINTS.me, authUserSchema).catch(() => null);
