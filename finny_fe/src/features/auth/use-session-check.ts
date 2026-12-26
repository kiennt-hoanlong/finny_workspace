import { useCallback, useEffect, useRef, useState } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOptimisticSearchParams } from 'nuqs/adapters/react-router/v8';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router';

import { SEARCH_CHECK_INTERVAL_MS } from './config';
import { useSessionQuery } from './hooks';
import { authKeys, pageCheckOptions, quietCheckOptions } from './queries';
import { ESessionCheck } from './types';

/** One time a page is opened, or brought back by the browser from its memory. */
interface IPageVisit {
  pathname: string;
  /** With the round, the key of the check: another one is another question to the server. */
  locationKey: string;
  round: number;
  /** Put away by the browser. Hidden then already, or it would flash when it is back. */
  isAway: boolean;
  /** Back from the memory of the browser. What it shows may be of a session that ended since. */
  isRestored: boolean;
  /** Restored after it had opened: it stays mounted, and only hides. */
  wasOpen: boolean;
}

const openPage = (pathname: string, locationKey: string, round: number): IPageVisit => ({
  pathname,
  locationKey,
  round,
  isAway: false,
  isRestored: false,
  wasOpen: false,
});

export interface IPageCheck {
  /** The page belongs in the tree. */
  isMounted: boolean;
  /** Not to be seen, mounted or not: the session is not confirmed yet. */
  isHidden: boolean;
  /** Set when a restored page could not be confirmed: what went wrong, for the user to try again. */
  failure: { error: unknown } | null;
  retry: () => void;
}

/**
 * Asks the server about the session each time the user opens another page, by a link, Back, Forward
 * or a redirect, and says whether the page may be there (FIN-01 UC 4.1, 6a). An end found leads to
 * the login page by itself (`useSessionEndRedirect`): until then the page is held. No answer lets
 * the page open, as the server checks every request of it anyway; only a page the browser brings
 * back from its memory waits for the answer, since it shows what was read before.
 */
export const usePageCheck = (): IPageCheck => {
  const { pathname, key } = useLocation();
  const { data: user } = useSessionQuery();
  const [visit, setVisit] = useState(() => openPage(pathname, key, 0));
  // Set while rendering, so that not even one render has the new page before its check.
  if (visit.pathname !== pathname) setVisit(openPage(pathname, key, visit.round + 1));

  const { data: check } = useQuery(pageCheckOptions(`${visit.locationKey}:${visit.round}`));
  const isUnknown = check?.outcome === ESessionCheck.Unknown;
  // Held until the session is marked: opened before that, the page would be refused what it reads.
  const isLimited = check?.outcome === ESessionCheck.Resigned && Boolean(user?.hasResigned);
  const isConfirmed =
    check?.outcome === ESessionCheck.Live || isLimited || (isUnknown && !visit.isRestored);
  const isMounted = isConfirmed || visit.wasOpen;

  const askAgain = useCallback(
    () =>
      setVisit((current) => ({
        ...current,
        round: current.round + 1,
        isAway: false,
        isRestored: true,
        wasOpen: isMounted,
      })),
    [isMounted],
  );

  useEffect(() => {
    // Committed at once: the browser takes the page as it is when the handler returns.
    const putAway = ({ persisted }: PageTransitionEvent): void => {
      if (persisted) flushSync(() => setVisit((current) => ({ ...current, isAway: true })));
    };
    const bringBack = ({ persisted }: PageTransitionEvent): void => {
      if (persisted) flushSync(askAgain);
    };
    window.addEventListener('pagehide', putAway);
    window.addEventListener('pageshow', bringBack);
    return () => {
      window.removeEventListener('pagehide', putAway);
      window.removeEventListener('pageshow', bringBack);
    };
  }, [askAgain]);

  return {
    isMounted,
    isHidden: visit.isAway || !isConfirmed,
    failure: isUnknown && visit.isRestored ? { error: check.error } : null,
    retry: askAgain,
  };
};

/**
 * Asks about the session of a page that stays on screen, which nothing covers meanwhile: each time
 * its own address is opened again, and once in SEARCH_CHECK_INTERVAL_MS while only its search
 * changes (a filter, a tab, the number of a list). Only an end found does anything.
 */
export const useQuietSessionCheck = (isPageOpen: boolean): void => {
  const queryClient = useQueryClient();
  const { pathname, key, search, hash } = useLocation();
  // The router does not hear of the search nuqs writes: this renders again for it.
  const written = useOptimisticSearchParams().toString();
  const last = useRef<{ pathname: string; key: string; address: string } | null>(null);
  const searchCheckedAt = useRef(-Infinity);

  useEffect(() => {
    const before = last.current;
    const address = `${search}${hash} ${window.location.search}`;
    last.current = { pathname, key, address };
    if (before?.pathname !== pathname) {
      void queryClient.cancelQueries({ queryKey: authKeys.quietChecks });
      return;
    }
    if (!isPageOpen || (before.key === key && before.address === address)) return;
    if (before.address !== address) {
      if (Date.now() - searchCheckedAt.current < SEARCH_CHECK_INTERVAL_MS) return;
      searchCheckedAt.current = Date.now();
    }
    // Rejects only when it is cancelled above: every other failure is an outcome, and changes nothing.
    queryClient.query(quietCheckOptions(`${key} ${address}`)).catch(() => undefined);
  }, [queryClient, isPageOpen, pathname, key, search, hash, written]);
};
