import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { login, logout } from './api';
import { getSafeRedirectPath, LOGIN_PATH } from './config';
import { authKeys, sessionOptions } from './queries';

import type { EUserRole } from '@finny/shared';
import type { QueryClient } from '@tanstack/react-query';

import type { TAuthUser } from './types';

export const useSessionQuery = () => useQuery(sessionOptions);

/** Whether the signed-in user has `role`. `false` for a guest and while the session loads. */
export const useHasRole = (role: EUserRole): boolean => useSessionQuery().data?.role === role;

/** Publishes the new session to mounted observers and drops everything the old one had cached. */
const setSession = (queryClient: QueryClient, user: TAuthUser | null): void => {
  queryClient.setQueryData(authKeys.session, user);
  queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== authKeys.session[0] });
};

export const useLoginMutation = (redirectTo: string) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: ({ user }) => {
      setSession(queryClient, user);
      void navigate(getSafeRedirectPath(redirectTo, '/'), { replace: true });
    },
  });
};

export const useLogoutMutation = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSettled: async () => {
      // Leave first, so a protected page doesn't add itself as ?next= when the user disappears.
      await navigate(LOGIN_PATH, { replace: true, flushSync: true });
      setSession(queryClient, null);
    },
  });
};
