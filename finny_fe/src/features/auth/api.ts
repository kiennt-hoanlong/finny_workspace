import { EApiErrorCode } from '@finny/shared';

import {
  apiClient,
  AUTH_ENDPOINTS,
  BFF_AUTH_ENDPOINTS,
  bffClient,
  emptyResponseSchema,
  hasErrorCode,
} from '@/lib';

import { SESSION_CHECK_TIMEOUT_MS } from './config';
import {
  authUserSchema,
  larkAppSchema,
  larkOpenResponseSchema,
  loginResponseSchema,
  sessionAccessSchema,
  workingCompaniesSchema,
} from './schemas';

import type {
  IChangePasswordInput,
  ILarkApp,
  ISessionAccess,
  IWorkingCompany,
} from '@finny/shared';

import type { TLarkOpenResponse, TLoginInput } from './schemas';
import type { ILoginResponse, TAuthUser } from './types';

/** Browser → this app's server, which logs in at the backend and sets httpOnly cookies. */
export const login = async (input: TLoginInput): Promise<ILoginResponse> =>
  bffClient(BFF_AUTH_ENDPOINTS.login, loginResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** The app of Finny on Lark; `appId` is `null` while Lark is not connected. Open to a guest. */
export const getLarkApp = async (): Promise<ILarkApp> =>
  apiClient(AUTH_ENDPOINTS.larkApp, larkAppSchema);

/**
 * Tells this app's server that the page opened inside Lark, with the one-time `code` Lark gave it
 * when it gave one (FIN-04 UC-04). The server may open a session, end the one that was open, or
 * leave things as they are, and sets the cookies to match.
 */
export const openInsideLark = async (code: string | null): Promise<TLarkOpenResponse> =>
  bffClient(BFF_AUTH_ENDPOINTS.larkOpen, larkOpenResponseSchema, {
    method: 'POST',
    body: JSON.stringify(code === null ? {} : { code }),
  });

export const logout = async (): Promise<void> =>
  bffClient(BFF_AUTH_ENDPOINTS.logout, emptyResponseSchema, { method: 'POST', body: '{}' });

/**
 * Browser → this app's server, which changes the password at the backend and clears the cookies:
 * the backend ends every session of the user, this one included.
 */
export const changePassword = async (input: IChangePasswordInput): Promise<void> =>
  bffClient(BFF_AUTH_ENDPOINTS.changePassword, emptyResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/**
 * Who is signed in, according to the backend (GET /auth/me). `apiClient` refreshes an expired
 * session first. Fails closed: a 401 or an unreachable backend both mean "no user". Only a session
 * of someone else rejects: the cache then keeps the user this tab is open for, whose email the
 * login page fills in.
 */
export const getSessionUser = async (timeoutMs?: number): Promise<TAuthUser | null> =>
  apiClient(AUTH_ENDPOINTS.me, authUserSchema, { timeoutMs }).catch((error: unknown) => {
    if (hasErrorCode(error, EApiErrorCode.SessionUserChanged)) throw error;
    return null;
  });

/**
 * Whether the session still stands (GET /auth/session): resolves, or rejects as any request would.
 * Goes through `apiClient`, so an access token that ran out is refreshed first, and an end is told
 * to the `onSessionEnd` listeners. Counts as activity of the user (QT-07 a): never send it on a
 * timer.
 */
export const checkSession = async (signal: AbortSignal): Promise<void> =>
  apiClient(AUTH_ENDPOINTS.session, emptyResponseSchema, {
    signal,
    timeoutMs: SESSION_CHECK_TIMEOUT_MS,
  });

/** What the session may do now, and at which company (GET /auth/access). */
export const getSessionAccess = async (signal: AbortSignal): Promise<ISessionAccess> =>
  apiClient(AUTH_ENDPOINTS.access, sessionAccessSchema, {
    signal,
    timeoutMs: SESSION_CHECK_TIMEOUT_MS,
  });

/** Every company the user holds a role at, the inactive ones included. */
export const getWorkingCompanies = async (): Promise<IWorkingCompany[]> =>
  apiClient(AUTH_ENDPOINTS.companies, workingCompaniesSchema);

/** Moves the session to another company; answers the user with the permissions held there. */
export const switchWorkingCompany = async (companyId: string): Promise<TAuthUser> =>
  apiClient(AUTH_ENDPOINTS.activeCompany, authUserSchema, {
    method: 'POST',
    body: JSON.stringify({ companyId }),
  });
