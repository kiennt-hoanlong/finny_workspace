import { useEffect, useRef } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';

import { hasErrorCode, isApiError, onPasswordChangeRequired } from '@/lib';

import { changePassword, login, logout } from './api';
import { getLandingPath, LOGIN_PATH, PASSWORD_CHANGED_LOGIN_PATH } from './config';
import { authKeys, sessionOptions } from './queries';
import { loginLandingStateSchema } from './schemas';
import { leaveEndedSession, leaveSession, rememberSessionEnd, setSession } from './session-cache';

import type { IChangePasswordInput, ILoginNotice } from '@finny/shared';

export const useSessionQuery = () => useQuery(sessionOptions);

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

export const useLogoutMutation = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    // Back then says that the session ended (6a). The login page opened here does not.
    onSettled: async () => {
      rememberSessionEnd(queryClient, { isRoleChange: false });
      await leaveSession(queryClient, navigate, LOGIN_PATH);
    },
  });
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
    // As after logging out, Back says that the session ended; the login page opened here does not.
    onSuccess: async () => {
      rememberSessionEnd(queryClient, { isRoleChange: false });
      await leaveSession(queryClient, navigate, PASSWORD_CHANGED_LOGIN_PATH);
    },
    onError: async (failure) => {
      if (!isApiError(failure, 401)) return;
      const isRoleChange = hasErrorCode(failure, EApiErrorCode.SessionEndedByRoleChange);
      await leaveEndedSession(queryClient, navigate, { next: pathname, isRoleChange });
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
