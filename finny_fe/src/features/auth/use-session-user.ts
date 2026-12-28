import { useEffect, useLayoutEffect } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { onSessionUserChanged, setSessionUserReader } from '@/lib';

import { sessionOptions, sessionUserChangedOptions } from './queries';

/**
 * Makes every request of this tab say which user it is open for, and remembers a refusal because
 * the session of the browser is of someone else by now: `RequireAuth` then covers the tab. The user
 * is the one of the session cache, read as each request is sent.
 */
export const useSessionUserMark = (): void => {
  const queryClient = useQueryClient();

  // Before the effects of the pages below, which send their first reads.
  useLayoutEffect(
    () => setSessionUserReader(() => queryClient.getQueryData(sessionOptions.queryKey)?.id ?? null),
    [queryClient],
  );
  useEffect(
    () =>
      onSessionUserChanged(() => {
        queryClient.setQueryData(sessionUserChangedOptions.queryKey, true);
      }),
    [queryClient],
  );
};

/** Whether this tab is still open for a user after someone else logged in, in another tab. */
export const useIsSessionUserChanged = (): boolean =>
  useQuery(sessionUserChangedOptions).data ?? false;
