import { EApiErrorCode } from '@finny/shared';
import { queryOptions, skipToken } from '@tanstack/react-query';

import { hasErrorCode, isApiError, KEPT_AFTER_WRITE } from '@/lib';

import {
  checkSession,
  getLarkApp,
  getSessionAccess,
  getSessionUser,
  getWorkingCompanies,
  openInsideLark,
} from './api';
import { SESSION_CHECK_TIMEOUT_MS } from './config';
import { isFillingIn } from './filling-in';
import { requestLarkCode } from './lark-client';
import { isLarkOpening, markLarkVisit } from './lark-visit';
import { ESessionCheck } from './types';

import type { ISessionAccess } from '@finny/shared';
import type { QueryClient } from '@tanstack/react-query';

import type { TLarkOpenResponse } from './schemas';
import type { ILostVisit, ISessionEndNote, TSessionCheck } from './types';

export const authKeys = {
  all: ['auth'] as const,
  session: ['auth', 'session'] as const,
  /** One for each company the tab worked in, by how many changes it had begun. */
  permissionCheck: (changes: number) => ['auth', 'permission-check', changes] as const,
  lostVisit: ['auth', 'lost-visit'] as const,
  companies: ['auth', 'companies'] as const,
  switchCompany: ['auth', 'switch-company'] as const,
  sessionEnd: ['auth', 'session-end'] as const,
  sessionUserChanged: ['auth', 'session-user-changed'] as const,
  /** The checks a page waits for before it opens, one for each time it is opened. */
  pageChecks: ['auth', 'session-check', 'page'] as const,
  pageCheck: (visit: string) => [...authKeys.pageChecks, visit] as const,
  /** The checks of a page already on screen, which stays there meanwhile. */
  quietChecks: ['auth', 'session-check', 'quiet'] as const,
  quietCheck: (visit: string) => [...authKeys.quietChecks, visit] as const,
  /** What Lark and the server said each time the page was opened inside Lark. */
  larkOpening: (round: number) => ['auth', 'lark-opening', round] as const,
};

/**
 * Never stale: the session of a tab changes only by what the tab does (login, a change of the
 * working company, a reload). A refetch in the background would move the tab to the company
 * chosen in another tab, and a form opened before that would be saved into the wrong company
 * instead of being refused (FIN-01 UC 4.3, 3b).
 */
export const sessionOptions = queryOptions({
  queryKey: authKeys.session,
  queryFn: () => getSessionUser(),
  staleTime: Infinity,
  // Not even after a read that failed, which leaves it stale: a covered tab sends nothing.
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  meta: KEPT_AFTER_WRITE,
});

/**
 * The session that ended last in this tab; `null` or missing when none did since the last login.
 * Never fetched, only written (`session-cache.ts`), and kept in memory alone: an email is personal
 * data, so it goes neither to the address nor to the storage of the browser.
 */
export const sessionEndOptions = queryOptions<ISessionEndNote | null>({
  queryKey: authKeys.sessionEnd,
  queryFn: skipToken,
  staleTime: Infinity,
  gcTime: Infinity,
  meta: KEPT_AFTER_WRITE,
});

/**
 * Whether the session of the browser was found to be of another user than the one this tab is open
 * for. Never fetched, only written, and kept until the tab logs in again or leaves the session.
 */
export const sessionUserChangedOptions = queryOptions<boolean>({
  queryKey: authKeys.sessionUserChanged,
  queryFn: skipToken,
  staleTime: Infinity,
  gcTime: Infinity,
  meta: KEPT_AFTER_WRITE,
});

export const workingCompaniesOptions = queryOptions({
  queryKey: authKeys.companies,
  queryFn: getWorkingCompanies,
});

const readFailure = (error: unknown): TSessionCheck => {
  if (isApiError(error, 401) || hasErrorCode(error, EApiErrorCode.SessionUserChanged)) {
    return { outcome: ESessionCheck.Ended };
  }
  if (hasErrorCode(error, EApiErrorCode.ResignedProfileOnly)) {
    return { outcome: ESessionCheck.Resigned };
  }
  return { outcome: ESessionCheck.Unknown, error };
};

/**
 * One check, then what a live session may do now, with an answer in SESSION_CHECK_TIMEOUT_MS whatever
 * it takes: `checkSession` limits each of its requests, not the refresh between them. That refresh
 * goes on, and an end it finds later still leads to the login page.
 */
const readSessionCheck = async (
  signal: AbortSignal,
  hasCompany: boolean,
): Promise<TSessionCheck> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new DOMException('The session check took too long', 'TimeoutError'));
    }, SESSION_CHECK_TIMEOUT_MS);
  });
  try {
    await Promise.race([checkSession(signal), deadline]);
    // Never what holds the page: a failure, or a backend without the route, changes nothing.
    const access = hasCompany
      ? await Promise.race([getSessionAccess(signal), deadline]).catch(() => null)
      : null;
    return { outcome: ESessionCheck.Live, access };
  } catch (error) {
    return readFailure(error);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * A change of the matrix ends no session and applies from the next action (FIN-01 QT-33 d): the
 * session of the tab takes over what the server says, and the menu, the pages and the buttons follow.
 * Not at another company, which another tab moved the session to: this one keeps its own until it is
 * chosen again (UC 4.3, 3b). Nor under a form being filled in, which the page would drop with the cell:
 * the server refuses its save, and the next page asked for takes the change over.
 */
const takeAccess = (queryClient: QueryClient, access: ISessionAccess): void => {
  const own = queryClient.getQueryData(sessionOptions.queryKey);
  const { activeCompanyId, ...held } = access;
  if (!own || (own.activeCompany?.id ?? null) !== activeCompanyId || isFillingIn()) return;
  queryClient.setQueryData(sessionOptions.queryKey, { ...own, ...held });
};

/**
 * Asked anew by its key alone. A failure is data here, not an error of the query: the pages read
 * the failed queries on screen to tell a lost connection (`useConnectionLost`), and this is none of
 * theirs. `always`: offline it fails at once, instead of holding the page until the network is back.
 */
const sessionCheckOptions = <TKey extends readonly string[]>(queryKey: TKey) =>
  queryOptions({
    queryKey,
    queryFn: async (context) => {
      // Reading the signal lets the query be cancelled once nothing on screen asks for it. Not in
      // the turn it starts in: StrictMode lets go of it there for a moment, which would send twice.
      await Promise.resolve();
      // Without a company the session has no cell, whatever the matrix says.
      const own = context.client.getQueryData(sessionOptions.queryKey);
      const check = await readSessionCheck(context.signal, Boolean(own?.activeCompany));
      // Before the page opens: one the user has just lost does not show.
      if (check.outcome === ESessionCheck.Live && check.access) {
        takeAccess(context.client, check.access);
      }
      return check;
    },
    retry: false,
    staleTime: Infinity,
    meta: KEPT_AFTER_WRITE,
    gcTime: 0,
    networkMode: 'always',
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });

export const pageCheckOptions = (visit: string) => sessionCheckOptions(authKeys.pageCheck(visit));

export const quietCheckOptions = (visit: string) => sessionCheckOptions(authKeys.quietCheck(visit));

/**
 * The last page left with nothing to show because another tab moved the session to a company that
 * closes it. Never fetched, only written (`use-refused-reads.ts`).
 */
export const lostVisitOptions = queryOptions<ILostVisit | null>({
  queryKey: authKeys.lostVisit,
  queryFn: skipToken,
  staleTime: Infinity,
  gcTime: Infinity,
  meta: KEPT_AFTER_WRITE,
});

/**
 * One opening of the page inside Lark (FIN-04 UC-04, steps 2 and 3): Lark is asked who has it
 * open, and the server answers with what follows. `null` while Lark is not connected: the page
 * then behaves as in a browser. Each opening is asked once, whatever remounts the page: the code
 * of Lark works a single time, and the answer may have opened or ended a session. `onAnswer` acts
 * on the answer before anyone reads it, so the page shows once the session it tells of is in place.
 *
 * A load of the page that is no opening, such as a reload, asks nothing while its session lives.
 */
export const larkOpeningOptions = (
  round: number,
  onAnswer: (answer: TLarkOpenResponse) => Promise<void>,
) =>
  queryOptions({
    queryKey: authKeys.larkOpening(round),
    queryFn: async ({ client }) => {
      const isReturn = round === 0 && !isLarkOpening();
      if (isReturn && (await client.query({ ...sessionOptions, staleTime: 'static' }))) return null;
      const { appId } = await getLarkApp();
      if (appId === null) return null;
      const answer = await openInsideLark(await requestLarkCode(appId));
      markLarkVisit();
      await onAnswer(answer);
      return answer;
    },
    staleTime: Infinity,
    meta: KEPT_AFTER_WRITE,
    gcTime: Infinity,
    retry: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
