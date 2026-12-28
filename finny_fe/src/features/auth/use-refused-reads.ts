import { useEffect } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';

import {
  endSessionElsewhere,
  getWorkingCompanyChangeCount,
  hasErrorCode,
  hasUnsavedChanges,
  isWorkingCompanyChanging,
  noteSessionElsewhere,
} from '@/lib';

import { getSessionUser } from './api';
import { SESSION_CHECK_TIMEOUT_MS } from './config';
import { authKeys, lostVisitOptions, sessionOptions } from './queries';

import type { Query, QueryClient } from '@tanstack/react-query';

import type { ILostVisit, TAuthUser } from './types';

/** The first part of the keys whose refusal is an answer, not news: the session, the screen checks. */
const OWN_KEYS: unknown[] = ['auth', 'access'];

interface IRefusedRead {
  /** The visit (`location.key`) the read was made in. */
  visit: string;
  /** Whether what the read was for is on screen all the same, from an earlier answer. */
  isShown: boolean;
}

/**
 * Whether leaving the page would drop what the user is filling in. Not every dialog reports its
 * changes, so an open one counts as such.
 */
const isFillingIn = (): boolean =>
  hasUnsavedChanges() || document.querySelector('dialog[open]') !== null;

/**
 * Which session refused a read, as far as it could be told: at the company of this tab, at the one
 * another tab moved it to, or at the one of before a change made meanwhile, after which every read
 * starts over on its own.
 */
type TRefusedBy = 'own' | 'other' | 'past' | 'unknown';

/** The user of the session; `null` when it cannot be read, `undefined` when it changed meanwhile. */
const readSessionAgain = async (
  queryClient: QueryClient,
): Promise<TAuthUser | null | undefined> => {
  const changes = getWorkingCompanyChangeCount();
  const fresh = await queryClient
    .query({
      queryKey: authKeys.permissionCheck(changes),
      queryFn: () => getSessionUser(SESSION_CHECK_TIMEOUT_MS),
      retry: false,
      staleTime: 0,
      gcTime: 0,
    })
    .catch(() => null);
  const isOfNow = changes === getWorkingCompanyChangeCount() && !isWorkingCompanyChanging();
  return isOfNow ? fresh : undefined;
};

/**
 * Asks once what the user may do now, and answers who refused them. At the company of this tab the
 * answer becomes the session: the menu follows it, and the gate of a page they lost
 * leads home. At another one, which another tab moved the session to, the tab keeps its company, for
 * the forms opened there (FIN-01 UC 4.3, 3b), and may take the session back; only the visit whose
 * page has nothing left to show is told what is allowed there.
 */
const readPermissionsAgain = async (
  queryClient: QueryClient,
  { visit, isShown }: IRefusedRead,
): Promise<TRefusedBy> => {
  const fresh = await readSessionAgain(queryClient);
  if (fresh === undefined) return 'past';
  const own = queryClient.getQueryData(sessionOptions.queryKey);
  if (!fresh || fresh.id !== own?.id) return 'unknown';
  if (fresh.activeCompany?.id === own.activeCompany?.id) {
    endSessionElsewhere();
    queryClient.setQueryData(sessionOptions.queryKey, fresh);
    return 'own';
  }
  noteSessionElsewhere();
  if (!isShown && !isFillingIn()) {
    queryClient.setQueryData<ILostVisit>(authKeys.lostVisit, {
      visit,
      permissions: fresh.permissions,
    });
  }
  return 'other';
};

/**
 * Keeps on screen what an earlier answer gave, with the form filled in over it, until it is known
 * which company refused the read. `fetchFailureReason` still has the refusal, for a read that repeats
 * on its own to stop. The function returned shows the refusal after all, unless the query has been
 * read again.
 */
const holdAnswer = (query: Query, error: Error): (() => void) => {
  const { dataUpdatedAt } = query.state;
  query.setState({ status: 'success', error: null });
  return () => {
    const { state } = query;
    const isAsHeld = state.fetchStatus === 'idle' && state.dataUpdatedAt === dataUpdatedAt;
    if (isAsHeld) query.setState({ status: 'error', error });
  };
};

const isRefusedRead = (query: Query, error: unknown): boolean =>
  query.isActive() &&
  !OWN_KEYS.includes(query.queryKey[0]) &&
  hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden);

/**
 * The session of a tab is read once, so a cell taken away since still counts here until the server
 * refuses a read of the page (FIN-01 QT-33 d). The server has logged that refusal; nothing is
 * reported again. A refused write is not one: it says why where it was made.
 */
export const useRefusedReads = (): void => {
  const queryClient = useQueryClient();
  const { key: visit } = useLocation();

  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type !== 'error') return;
        const { query, action } = event;
        if (!isRefusedRead(query, action.error) || isWorkingCompanyChanging()) return;
        const isShown = query.state.data !== undefined;
        // Asked for by the user, as "Xem thêm" is: the list answers with the refusal.
        const isReplaced = isShown && !query.state.fetchMeta?.fetchMore;
        const release = isReplaced ? holdAnswer(query, action.error) : undefined;
        void readPermissionsAgain(queryClient, { visit, isShown }).then((refusedBy) => {
          const isToldNow = refusedBy === 'own' || (refusedBy === 'unknown' && !isFillingIn());
          if (isToldNow) release?.();
        });
      }),
    [queryClient, visit],
  );
};

/**
 * What the user may do where the session is, once a page of this visit was refused there; `null`
 * for any other visit, whose reads are judged anew.
 */
export const useLostVisitPermissions = (): string[] | null => {
  const { key } = useLocation();
  const { data: lost } = useQuery(lostVisitOptions);
  return lost?.visit === key ? lost.permissions : null;
};
