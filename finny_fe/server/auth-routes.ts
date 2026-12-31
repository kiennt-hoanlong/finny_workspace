import { EApiErrorCode, ELarkOpenOutcome } from '@finny/shared';
import { Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { serialize } from 'hono/utils/cookie';

import { changePasswordSchema, larkOpenInputSchema, loginSchema } from '@/features/auth/schemas';
import { AUTH_ENDPOINTS } from '@/lib/endpoints';
import { readResponse } from '@/lib/http';

import {
  isJsonRequest,
  NOT_JSON_MESSAGE,
  readRequestOrigin,
  relayResponse,
  requestBackend,
} from './backend-request';
import { backendLarkOpenSchema, backendLoginSchema } from './backend-schemas';
import { respondWithError } from './request-context';
import {
  ACCESS_TOKEN_COOKIE,
  composeAuthCookies,
  composeClearedAuthCookies,
  composeRoleChangeCookies,
  REFRESH_TOKEN_COOKIE,
} from './session-cookies';
import { refuseOtherUser } from './session-user';
import { ERefreshOutcome, refreshTokens } from './token-refresh';

import type { ITokenPair } from '@finny/shared';

import type { IAppEnv, TAppContext } from './request-context';
import type { IAuthCookie } from './session-cookies';

const setCookies = (context: TAppContext, cookies: IAuthCookie[]): void =>
  cookies.forEach(({ name, value, options }) => setCookie(context, name, value, options));

/**
 * The session is over, or there was none: 401, and the browser drops the cookies. After a change of
 * roles the refresh token stays, for every tab to be told so and not only the first to ask. A request
 * that carried no token has none dropped: by the time the answer arrives, someone may have logged in.
 */
const answerSessionOver = (context: TAppContext, code?: EApiErrorCode): Response => {
  const isRoleChange = code === EApiErrorCode.SessionEndedByRoleChange;
  const hasToken = [ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE].some((name) =>
    getCookie(context, name),
  );
  if (hasToken) {
    setCookies(context, isRoleChange ? composeRoleChangeCookies() : composeClearedAuthCookies());
  }
  return respondWithError(context, 401, 'No valid session', code);
};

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
 * FIN-04 UC-04: the page opened inside Lark and sends the one-time code Lark gave it. The backend
 * is also told which session the browser holds, by the refresh token of its cookie, to check
 * that Lark is still open as that user. It answers one of three things: the session goes on;
 * it ended, or there was none, and the login screen is to be shown (a session that ended has its
 * cookies dropped); or Lark vouched for someone who signs in without a password, whose tokens
 * go into the cookies as after a login. The refresh token is only read: it is not used up.
 */
authRoutes.post('/lark/open', async (context) => {
  const input = larkOpenInputSchema.safeParse(await context.req.json().catch(() => null));
  if (!input.success) {
    return respondWithError(context, 400, 'Invalid input', EApiErrorCode.ValidationFailed);
  }

  const refreshToken = getCookie(context, REFRESH_TOKEN_COOKIE);
  const upstream = await requestBackend(AUTH_ENDPOINTS.larkOpen, {
    method: 'POST',
    body: JSON.stringify({ ...input.data, ...(refreshToken ? { refreshToken } : {}) }),
    ...readRequestOrigin(context),
  });
  if (!upstream.ok) return relayResponse(upstream);

  const opened = backendLarkOpenSchema.safeParse(await readResponse(upstream));
  if (!opened.success) return respondWithError(context, 502, 'Bad gateway');

  const result = opened.data;
  if (result.outcome === ELarkOpenOutcome.SignedIn) {
    const { user, notice, ...tokens } = result.login;
    setCookies(context, composeAuthCookies(tokens));
    return context.json({ outcome: result.outcome, user, notice });
  }
  if (result.outcome === ELarkOpenOutcome.PasswordNeeded) {
    if (result.hasEndedSession) setCookies(context, composeClearedAuthCookies());
    return context.json({ outcome: result.outcome, hint: result.hint, ticket: result.ticket });
  }
  return context.json({ outcome: result.outcome });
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
    const refresh = await refreshTokens(refreshToken, origin);
    if (refresh.outcome === ERefreshOutcome.Rotated) await endSession(refresh.tokens.accessToken);
  }

  setCookies(context, composeClearedAuthCookies());
  return context.body(null, 204);
});

/**
 * Changes the password of the signed-in user. The backend ends every session of the user on
 * success, this one included, so the cookies are cleared with it. As for logout, an access token
 * that is gone or expired is replaced through the refresh token first; a refusal that follows
 * carries the rotated pair, because the refresh token the browser holds has been used up. When the
 * refresh gets no answer about the session, that failure is the answer and the cookies stay.
 */
authRoutes.post('/change-password', refuseOtherUser, async (context) => {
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
    const refresh = await refreshTokens(refreshToken, origin);
    if (refresh.outcome === ERefreshOutcome.Unknown) return refresh.response;
    if (refresh.outcome === ERefreshOutcome.Refused)
      return answerSessionOver(context, refresh.code);
    rotated = refresh.tokens;
    upstream = await changePassword(rotated.accessToken);
  }

  if (!upstream) return answerSessionOver(context);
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

/**
 * Rotates the session: the backend's refresh token is single-use, so both cookies are replaced. A
 * refusal drops them (`answerSessionOver`) and carries the backend's code, which tells the browser
 * that it did hold a session, and why that one ended. Without an answer about the session the
 * cookies stay, and the browser gets the failure itself.
 */
authRoutes.post('/refresh', refuseOtherUser, async (context) => {
  const refreshToken = getCookie(context, REFRESH_TOKEN_COOKIE);
  if (!refreshToken) return answerSessionOver(context);

  const refresh = await refreshTokens(refreshToken, readRequestOrigin(context));
  if (refresh.outcome === ERefreshOutcome.Unknown) return refresh.response;
  if (refresh.outcome === ERefreshOutcome.Refused) return answerSessionOver(context, refresh.code);
  setCookies(context, composeAuthCookies(refresh.tokens));
  return context.body(null, 204);
});
