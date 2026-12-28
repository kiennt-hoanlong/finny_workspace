import { EApiErrorCode, SESSION_USER_HEADER } from '@finny/shared';
import { getCookie } from 'hono/cookie';
import { z } from 'zod';

import { logger } from './logger';
import { respondWithError } from './request-context';
import { ACCESS_TOKEN_COOKIE, readTokenUserId, REFRESH_TOKEN_COOKIE } from './session-cookies';

import type { MiddlewareHandler } from 'hono';

import type { IAppEnv } from './request-context';

const userIdSchema = z.uuid();

const ID_IN_PATH = /[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}/gi;

/**
 * Refuses a request of a tab opened for another user than the one its cookies belong to. The tabs of
 * a browser share the cookies, so once someone else has logged in, a tab still open for the user
 * before would read and write as them (FIN-01 QT-08 d). The mark and the cookies come in the same
 * request, so nothing can change between the two. Both tokens are compared: the access token is
 * gone after 15 minutes, and the refresh token alone then opens the session.
 *
 * Not a check of who is calling: the tokens are read without being verified, which is the backend's
 * to do. A request without a mark goes on, as does one whose tokens name nobody. Not for the login
 * and the logout: both must work whoever the cookies belong to.
 */
export const refuseOtherUser: MiddlewareHandler<IAppEnv> = async (context, next) => {
  const mark = context.req.header(SESSION_USER_HEADER);
  if (mark === undefined) return next();
  if (!userIdSchema.safeParse(mark).success) {
    return respondWithError(context, 400, 'Invalid input', EApiErrorCode.ValidationFailed);
  }

  const isOtherUser = [ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE]
    .map((name) => readTokenUserId(getCookie(context, name)))
    .some((userId) => userId !== null && userId !== mark);
  if (!isOtherUser) return next();

  // The address may hold the id of a user (`/users/:id`): the log names nobody.
  const { method } = context.req;
  const path = context.req.path.replace(ID_IN_PATH, ':id');
  logger.info({ requestId: context.get('requestId'), method, path }, 'session.user_changed');
  return respondWithError(
    context,
    409,
    'The session belongs to another user',
    EApiErrorCode.SessionUserChanged,
  );
};
