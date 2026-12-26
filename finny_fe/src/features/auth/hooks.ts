import { useEffect, useRef } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';

import { isApiError, onPasswordChangeRequired, onSessionEnd } from '@/lib';

import { changePassword, login, logout } from './api';
import {
  composeLoginPath,
  getLandingPath,
  LOGIN_PATH,
  LOGIN_REASON_SESSION_ENDED,
  PASSWORD_CHANGED_LOGIN_PATH,
} from './config';
import { authKeys, sessionOptions } from './queries';
import { loginLandingStateSchema } from './schemas';

import type { IChangePasswordInput, ILoginNotice } from '@finny/shared';
import type { QueryClient } from '@tanstack/react-query';
import type { NavigateFunction } from 'react-router';

import type { TAuthUser } from './types';

export const useSessionQuery = () => useQuery(sessionOptions);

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
      const target = getLandingPath(user, redirectTo, '/');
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
  state: unknown = null,
): Promise<void> => {
  setSession(queryClient, null);
  await navigate(path, { replace: true, flushSync: true, state });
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
        const user = queryClient.getQueryData(sessionOptions.queryKey);
        if (!user) return;
        const loginPath = composeLoginPath(`${pathname}${search}`, LOGIN_REASON_SESSION_ENDED);
        void leaveSession(queryClient, navigate, loginPath, { email: user.email });
      }),
    [navigate, queryClient, pathname, search],
  );
};

const NO_PASSWORDS: IChangePasswordInput = { currentPassword: '', newPassword: '' };

/**
 * Changes the password (FIN-01 UC 4.2). The backend ends every session of the user, so success
 * drops the session here too and opens the login page, which says to log in again. A 401 means
 * the session had already ended: the login page then leads back to the page this was asked on.
 *
 * As in `usePasswordConfirmation`, the passwords wait in a ref for the one call: the variables
 * of a mutation stay in the mutation cache.
 */
export const useChangePasswordMutation = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const passwords = useRef(NO_PASSWORDS);
  const { mutate, isPending, error, submittedAt } = useMutation({
    mutationFn: async () => changePassword(passwords.current),
    onSettled: () => {
      passwords.current = NO_PASSWORDS;
    },
    onSuccess: async () => leaveSession(queryClient, navigate, PASSWORD_CHANGED_LOGIN_PATH),
    onError: async (failure) => {
      if (!isApiError(failure, 401)) return;
      const user = queryClient.getQueryData(sessionOptions.queryKey);
      const loginPath = composeLoginPath(pathname, LOGIN_REASON_SESSION_ENDED);
      await leaveSession(queryClient, navigate, loginPath, user ? { email: user.email } : null);
    },
  });

  const submit = (input: IChangePasswordInput, onError: (failure: unknown) => void): void => {
    passwords.current = input;
    mutate(undefined, { onError });
  };
  return { submit, isPending, error, attemptedAt: submittedAt };
};

/**
 * When the backend refuses a request because the user is on a temporary password, marks the
 * session so: `PasswordChangeGate` then opens the change-password page (FIN-01 UC 4.2, 1a).
 */
export const usePasswordChangeRequired = (): void => {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      onPasswordChangeRequired(() => {
        // The refusal may arrive while the session is still being read: wait for that read.
        void queryClient.query(sessionOptions).then((user) => {
          if (user)
            queryClient.setQueryData(authKeys.session, { ...user, mustChangePassword: true });
        });
      }),
    [queryClient],
  );
};
