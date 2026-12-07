import { Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';

import { ACCESS_TOKEN_COOKIE, AUTH_ENDPOINTS, REFRESH_TOKEN_COOKIE } from '@/features/auth/config';
import { backendLoginSchema, loginSchema } from '@/features/auth/schemas';
import { readResponse } from '@/lib/http';

import { isJsonRequest, relayResponse, requestBackend } from './backend-request';
import { getClientIp } from './client-ip';
import { composeAuthCookies, composeClearedAuthCookies } from './session-cookies';
import { refreshTokens } from './token-refresh';

import type { Context } from 'hono';

import type { IAuthCookie } from './session-cookies';

const setCookies = (context: Context, cookies: IAuthCookie[]): void =>
  cookies.forEach(({ name, value, options }) => setCookie(context, name, value, options));

export const authRoutes = new Hono();

authRoutes.use(async (context, next) => {
  if (context.req.method === 'POST' && !isJsonRequest(context.req.raw)) {
    return context.body(null, 415);
  }
  return next();
});

/** Logs in at the backend, keeps its tokens in httpOnly cookies and returns only the user. */
authRoutes.post('/login', async (context) => {
  const input = loginSchema.safeParse(await context.req.json().catch(() => null));
  if (!input.success) return context.json({ message: 'Invalid input' }, 400);

  const upstream = await requestBackend(AUTH_ENDPOINTS.login, {
    method: 'POST',
    body: JSON.stringify(input.data),
    clientIp: getClientIp(context),
  });
  if (!upstream.ok) return relayResponse(upstream);

  const session = backendLoginSchema.safeParse(await readResponse<unknown>(upstream));
  if (!session.success) return context.json({ message: 'Bad gateway' }, 502);

  const { user, ...tokens } = session.data;
  setCookies(context, composeAuthCookies(tokens));
  return context.json({ user });
});

/** Revokes the refresh token at the backend (best effort), then always clears the cookies. */
authRoutes.post('/logout', async (context) => {
  const accessToken = getCookie(context, ACCESS_TOKEN_COOKIE);
  if (accessToken) {
    await requestBackend(AUTH_ENDPOINTS.logout, {
      method: 'POST',
      accessToken,
      clientIp: getClientIp(context),
    });
  }

  setCookies(context, composeClearedAuthCookies());
  return context.body(null, 204);
});

/** Rotates the session: the backend's refresh token is single-use, so both cookies are replaced. */
authRoutes.post('/refresh', async (context) => {
  const refreshToken = getCookie(context, REFRESH_TOKEN_COOKIE);
  const tokens = refreshToken ? await refreshTokens(refreshToken, getClientIp(context)) : null;

  setCookies(context, tokens ? composeAuthCookies(tokens) : composeClearedAuthCookies());
  return context.body(null, tokens ? 204 : 401);
});
