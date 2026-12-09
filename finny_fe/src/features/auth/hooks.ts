import { useEffect } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';

import { onSessionEnd } from '@/lib';

import { login, logout } from './api';
import {
  CHANGE_PASSWORD_PATH,
  composeLoginPath,
  getSafeRedirectPath,
  LOGIN_PATH,
  LOGIN_REASON_SESSION_ENDED,
} from './config';
import { authKeys, sessionOptions } from './queries';
import { loginLandingStateSchema } from './schemas';

import type { EUserRole, ILoginNotice } from '@finny/shared';
import type { QueryClient } from '@tanstack/react-query';
import type { NavigateFunction } from 'react-router';

import type { TAuthUser } from './types';

export const useSessionQuery = () => useQuery(sessionOptions);

/** Whether the signed-in user has `role`. `false` for a guest and while the session loads. */
export const useHasRole = (role: EUserRole): boolean => useSessionQuery().data?.role === role;

/** Publishes the new session to mounted observers and drops everything the old one had cached. */
const setSession = (queryClient: QueryClient, user: TAuthUser | null): void => {
  queryClient.setQueryData(authKeys.session, user);
  queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== authKeys.all[0] });
  queryClient.removeQueries({ queryKey: authKeys.companies });
};

/**
 * After login: a temporary password leads to the change-password page and nowhere else. Otherwise
 * the user goes to `redirectTo`, and the notice of the login travels in the navigation state.
 */
export const useLoginMutation = (redirectTo: string) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    // Observers of the session hear of the user only after the current task, and by then the new
    // page is committed (`flushSync`, which needs the RouterProvider of `react-router/dom`). So
    // the guest-only guard never redirects on its own, which would drop the notice.
    onSuccess: async ({ user, notice }) => {
      setSession(queryClient, user);
      const target = user.mustChangePassword
        ? CHANGE_PASSWORD_PATH
        : getSafeRedirectPath(redirectTo, '/');
      await navigate(target, {
        replace: true,
        flushSync: true,
        state: notice ? { loginNotice: notice } : null,
      });
    },
  });
};

export const useLoginNotice = (): ILoginNotice | null => {
  const { state } = useLocation();
  const landing = loginLandingStateSchema.safeParse(state);
  return landing.success ? landing.data.loginNotice : null;
};

/**
 * Ends the session in the browser and opens `path`. As after login, the new page is committed
 * before any route guard hears of the change: neither the guard of the page left nor the one of
 * the login page gets to redirect on its own. This holds only while the target route has no
 * loader and is not lazy: either one delays the commit past the guards.
 */
const leaveSession = async (
  queryClient: QueryClient,
  navigate: NavigateFunction,
  path: string,
): Promise<void> => {
  setSession(queryClient, null);
  await navigate(path, { replace: true, flushSync: true });
};

export const useLogoutMutation = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSettled: async () => leaveSession(queryClient, navigate, LOGIN_PATH),
  });
};

/**
 * When a request of a signed-in user is answered 401 (the session expired or was ended), drops
 * the session and opens the login page, which says so. A visitor who never signed in has no
 * user in the cache, so nothing happens for them.
 */
export const useSessionEndRedirect = (): void => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname, search } = useLocation();

  useEffect(
    () =>
      onSessionEnd(() => {
        if (!queryClient.getQueryData(sessionOptions.queryKey)) return;
        const loginPath = composeLoginPath(`${pathname}${search}`, LOGIN_REASON_SESSION_ENDED);
        void leaveSession(queryClient, navigate, loginPath);
      }),
    [navigate, queryClient, pathname, search],
  );
};
