import { useEffect, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router';

import { onResignedProfileOnly } from '@/lib';

import { isKeptToProfile, PROFILE_PATH } from './config';
import { useSessionQuery } from './hooks';
import { authKeys, sessionOptions } from './queries';

/**
 * Whether the frame may read its own data, what it asks for whoever is signed in whatever the page:
 * the requests waiting for the user and the like. Not for someone who only has their profile: the
 * pages it leads to are closed to them (FIN-01 UC 4.1, 5b and 5c). Every such read takes its
 * `enabled` from here, and while this is `false` shows nothing, not even what the cache still holds.
 */
export const useFrameDataEnabled = (): boolean => {
  const { data: user } = useSessionQuery();
  return user ? !isKeptToProfile(user) : false;
};

/**
 * When the backend refuses a request because the user has resigned everywhere since the session was
 * read, marks the session so: `RequireAuth` then opens the profile, the one page left to them (Bảng
 * 3.7d). Refusals that come together find the session marked by the first.
 *
 * Answers whether it was at the address of now that this happened. Such a page was in use, not
 * opened by its address, and the server has logged the request it refused. It holds until the
 * profile opens; the same address opened later is one opened. So is a page `SessionGate` still
 * holds: it has read nothing yet, and the check it waits for is refused without being logged.
 */
export const useResignedSession = (): { isLimitedHere: boolean } => {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const [limitedAt, setLimitedAt] = useState<string | null>(null);
  if (limitedAt !== null && pathname === PROFILE_PATH) setLimitedAt(null);

  useEffect(
    () =>
      onResignedProfileOnly(() => {
        // Read as the refusal comes: the gate has let go by the time the session is marked.
        const isPageHeld =
          queryClient.isFetching({
            queryKey: authKeys.pageChecks,
            predicate: ({ state }) => state.data === undefined,
          }) > 0;
        // The refusal may arrive while the session is still being read: wait for that read.
        void queryClient.query(sessionOptions).then(() => {
          // As it is now: another refusal may have marked it since this one asked.
          const user = queryClient.getQueryData(sessionOptions.queryKey);
          if (!user || user.hasResigned) return;
          // Committed before the session changes, so no render sees the one without the other.
          if (!isPageHeld) flushSync(() => setLimitedAt(pathname));
          queryClient.setQueryData(authKeys.session, {
            ...user,
            hasResigned: true,
            activeCompany: null,
            permissions: [],
            rootPermissions: [],
            isActiveDirector: false,
          });
        });
      }),
    [queryClient, pathname],
  );

  return { isLimitedHere: limitedAt === pathname };
};
