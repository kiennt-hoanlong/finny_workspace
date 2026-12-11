import { EApiErrorCode } from '@finny/shared';
import { Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { serialize } from 'hono/utils/cookie';

import { changePasswordSchema, loginSchema } from '@/features/auth/schemas';
import { AUTH_ENDPOINTS } from '@/lib/endpoints';
import { readResponse } from '@/lib/http';

import {
  isJsonRequest,
  NOT_JSON_MESSAGE,
  readRequestOrigin,
  relayResponse,
  requestBackend,
} from './backend-request';
import { backendLoginSchema } from './backend-schemas';
import { respondWithError } from './request-context';
import {
  ACCESS_TOKEN_COOKIE,
  composeAuthCookies,
  composeClearedAuthCookies,
  REFRESH_TOKEN_COOKIE,
} from './session-cookies';
import { refreshTokens } from './token-refresh';

import type { ITokenPair } from '@finny/shared';

import type { IAppEnv, TAppContext } from './request-context';
import type { IAuthCookie } from './session-cookies';

const setCookies = (context: TAppContext, cookies: IAuthCookie[]): void =>
  cookies.forEach(({ name, value, options }) => setCookie(context, name, value, options));

export const authRoutes = new Hono<IAppEnv>();

authRoutes.use(async (context, next) => {
  if (context.req.method === 'POST' && !isJsonRequest(context.req.raw)) {
    return respondWithError(context, 415, NOT_JSON_MESSAGE);
  }
  return next();
});

/**
 * Logs in at the backend, keeps its tokens in httpOnly cookies and returns the user and the
 * login notice. The input is only checked for being filled in: whether an email is well formed
 * is the backend's answer to give, the same one as for a wrong password.
 */
authRoutes.post('/login', async (context) => {
  const input = loginSchema.safeParse(await context.req.json().catch(() => null));
  if (!input.success) {
    return respondWithError(context, 400, 'Invalid input', EApiErrorCode.ValidationFailed);
  }

  const upstream = await requestBackend(AUTH_ENDPOINTS.login, {
    method: 'POST',
    body: JSON.stringify(input.data),
    ...readRequestOrigin(context),
  });
  if (!upstream.ok) return relayResponse(upstream);

  const session = backendLoginSchema.safeParse(await readResponse(upstream));
  if (!session.success) return respondWithError(context, 502, 'Bad gateway');

  const { user, notice, ...tokens } = session.data;
  setCookies(context, composeAuthCookies(tokens));
  return context.json({ user, notice });
});

/**
 * Ends the session at the backend (best effort), then always clears the cookies. The access cookie
 * is short-lived, so it is often gone or expired while the session is still open: the refresh
 * token then buys one more access token, only to end the session with it.
 */
authRoutes.post('/logout', async (context) => {
  const origin = readRequestOrigin(context);
  const endSession = async (accessToken: string | undefined): Promise<boolean> => {
    if (!accessToken) return false;
    const upstream = await requestBackend(AUTH_ENDPOINTS.logout, {
      method: 'POST',
      accessToken,
      ...origin,
    });
    return upstream.status !== 401;
  };

  const refreshToken = getCookie(context, REFRESH_TOKEN_COOKIE);
  if (!(await endSession(getCookie(context, ACCESS_TOKEN_COOKIE))) && refreshToken) {
    const tokens = await refreshTokens(refreshToken, origin);
    await endSession(tokens?.accessToken);
  }

  setCookies(context, composeClearedAuthCookies());
  return context.body(null, 204);
});

/**
 * Changes the password of the signed-in user. The backend ends every session of the user on
 * success, this one included, so the cookies are cleared with it. As for logout, an access token
 * that is gone or expired is replaced through the refresh token first; a refusal that follows
 * carries the rotated pair, because the refresh token the browser holds has been used up.
 */
authRoutes.post('/change-password', async (context) => {
  const input = changePasswordSchema.safeParse(await context.req.json().catch(() => null));
  if (!input.success) {
    return respondWithError(context, 400, 'Invalid input', EApiErrorCode.ValidationFailed);
  }

  const origin = readRequestOrigin(context);
  const changePassword = async (token: string): Promise<Response> =>
    requestBackend(AUTH_ENDPOINTS.changePassword, {
      method: 'POST',
      body: JSON.stringify(input.data),
      accessToken: token,
      ...origin,
    });

  const accessToken = getCookie(context, ACCESS_TOKEN_COOKIE);
  const refreshToken = getCookie(context, REFRESH_TOKEN_COOKIE);
  let upstream = accessToken ? await changePassword(accessToken) : null;
  let rotated: ITokenPair | null = null;
  if ((!upstream || upstream.status === 401) && refreshToken) {
    rotated = await refreshTokens(refreshToken, origin);
    upstream = rotated ? await changePassword(rotated.accessToken) : null;
  }

  if (!upstream) {
    setCookies(context, composeClearedAuthCookies());
    return respondWithError(context, 401, 'No valid session');
  }
  if (upstream.status === 204) {
    setCookies(context, composeClearedAuthCookies());
    return context.body(null, 204);
  }
  const response = relayResponse(upstream);
  if (rotated) {
    composeAuthCookies(rotated).forEach(({ name, value, options }) =>
      response.headers.append('Set-Cookie', serialize(name, value, options)),
    );
  }
  return response;
});

/** Rotates the session: the backend's refresh token is single-use, so both cookies are replaced. */
authRoutes.post('/refresh', async (context) => {
  const refreshToken = getCookie(context, REFRESH_TOKEN_COOKIE);
  const tokens = refreshToken
    ? await refreshTokens(refreshToken, readRequestOrigin(context))
    : null;

  if (!tokens) {
    setCookies(context, composeClearedAuthCookies());
    return respondWithError(context, 401, 'No valid session');
  }
  setCookies(context, composeAuthCookies(tokens));
  return context.body(null, 204);
});
