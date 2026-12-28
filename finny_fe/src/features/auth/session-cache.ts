import { endSessionElsewhere } from '@/lib';

import { composeLoginPath, LOGIN_REASON_ROLE_CHANGED, LOGIN_REASON_SESSION_ENDED } from './config';
import { authKeys, sessionOptions } from './queries';

import type { QueryClient } from '@tanstack/react-query';
import type { NavigateFunction } from 'react-router';

import type { ISessionEndNote, TAuthUser } from './types';

/**
 * Publishes the new session to mounted observers and drops everything the old one had cached. A
 * login also makes the tab forget the session that ended before it. Either way the tab is no longer
 * open for a user someone else has taken the place of.
 */
export const setSession = (queryClient: QueryClient, user: TAuthUser | null): void => {
  queryClient.setQueryData(authKeys.session, user);
  endSessionElsewhere();
  if (user) queryClient.setQueryData(authKeys.sessionEnd, null);
  queryClient.setQueryData(authKeys.sessionUserChanged, false);
  queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== authKeys.all[0] });
  queryClient.removeQueries({ queryKey: authKeys.companies });
};

/**
 * Ends the session in the browser and opens `path`. As after login, the new page is committed
 * before any route guard hears of the change: neither the guard of the page left nor the one of
 * the login page gets to redirect on its own. This holds only while the target route has no
 * loader and is not lazy: either one delays the commit past the guards.
 */
export const leaveSession = async (
  queryClient: QueryClient,
  navigate: NavigateFunction,
  path: string,
  state: unknown = null,
): Promise<void> => {
  setSession(queryClient, null);
  await navigate(path, { replace: true, flushSync: true, state });
};

/** Remembers the end of the user's session, or of one this tab never read the user of. */
export const rememberSessionEnd = (
  queryClient: QueryClient,
  { isRoleChange }: { isRoleChange: boolean },
): ISessionEndNote => {
  const note: ISessionEndNote = {
    reason: isRoleChange ? LOGIN_REASON_ROLE_CHANGED : LOGIN_REASON_SESSION_ENDED,
    email: queryClient.getQueryData(sessionOptions.queryKey)?.email ?? '',
  };
  queryClient.setQueryData(authKeys.sessionEnd, note);
  return note;
};

/** 6a: the session was ended by the server. Opens the login page, which leads back to `next`. */
export const leaveEndedSession = async (
  queryClient: QueryClient,
  navigate: NavigateFunction,
  { next, isRoleChange }: { next: string; isRoleChange: boolean },
): Promise<void> => {
  const { reason, email } = rememberSessionEnd(queryClient, { isRoleChange });
  await leaveSession(queryClient, navigate, composeLoginPath(next, reason), { email });
};
