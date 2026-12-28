import { useEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';

import { getSessionEnd, onSessionEnd } from '@/lib';

import { authKeys, sessionEndOptions, sessionOptions, sessionUserChangedOptions } from './queries';
import { leaveEndedSession, rememberSessionEnd } from './session-cache';

import type { ISessionEndNote } from './types';

/** The session that ended in this tab, for the way to the login page to say so (6a). */
export const useSessionEndNote = (): ISessionEndNote | null =>
  useQuery(sessionEndOptions).data ?? null;

/**
 * When a request of a signed-in user is answered 401 (the session expired or was ended), drops
 * the session and opens the login page, which says so. A visitor who never signed in has no user
 * in the cache, so nothing happens for them. Neither has a page just loaded: when the server
 * refused a session the browser still held, that is only remembered, and `RequireAuth` says it.
 * A tab covered because someone else logged in stays where it is: the user chooses the way out.
 */
export const useSessionEndRedirect = (): void => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname, search } = useLocation();
  // Mounted on every page, so that the note is kept however long the login page stays open.
  useSessionEndNote();

  useEffect(
    () =>
      onSessionEnd(() => {
        if (queryClient.getQueryData(sessionUserChangedOptions.queryKey)) return;
        const { hadSession, isRoleChange } = getSessionEnd();
        if (queryClient.getQueryData(sessionOptions.queryKey)) {
          const next = `${pathname}${search}`;
          void leaveEndedSession(queryClient, navigate, { next, isRoleChange });
        } else if (hadSession && !queryClient.getQueryData(authKeys.sessionEnd)) {
          // Read from the cache: a refusal just before this one is not rendered yet.
          rememberSessionEnd(queryClient, { isRoleChange });
        }
      }),
    [navigate, queryClient, pathname, search],
  );
};
