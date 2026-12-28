import { EApiErrorCode, SESSION_USER_HEADER } from '@finny/shared';

import { readRefusalCode } from './session-refresh';

type TSessionUserReader = () => string | null;

const CONFLICT = 409;

const readNoUser: TSessionUserReader = () => null;

let readSessionUserId = readNoUser;

/**
 * Tells the API client where to read the id of the user this tab is open for, as
 * `setWorkingCompanyReader` does for the company. Returns the function that removes it.
 */
export const setSessionUserReader = (reader: TSessionUserReader): (() => void) => {
  readSessionUserId = reader;
  return () => {
    if (readSessionUserId === reader) readSessionUserId = readNoUser;
  };
};

/**
 * For work of several requests, which goes on after its page is gone: the function returned says
 * whether the tab is still open for the user who started it. The next request would otherwise be
 * sent as whoever logged in on this tab meanwhile.
 */
export const holdSessionUser = (): (() => boolean) => {
  const userId = readSessionUserId();
  return () => readSessionUserId() === userId;
};

/**
 * Marks a request with the user this tab is open for. The tabs of a browser share the cookies: the
 * server of this app refuses the request when they belong to someone else by now. A mark already
 * there stays, so that a request sent again is still of the user who made it.
 */
export const withSessionUser = <TInit extends RequestInit>(init: TInit): TInit => {
  const headers = new Headers(init.headers);
  const userId = readSessionUserId();
  if (!userId || headers.has(SESSION_USER_HEADER)) return init;
  headers.set(SESSION_USER_HEADER, userId);
  return { ...init, headers };
};

/**
 * Whether `response` says that the session belongs to another user than the one this tab is open
 * for. Not when the request was of a user this tab has left since. `response` is left unread, for
 * its caller.
 */
export const isSessionOfOtherUser = async (
  response: Response,
  request: RequestInit,
): Promise<boolean> => {
  if (response.status !== CONFLICT) return false;
  const mark = new Headers(request.headers).get(SESSION_USER_HEADER);
  const code = await readRefusalCode(response.clone());
  return code === EApiErrorCode.SessionUserChanged && mark === readSessionUserId();
};
