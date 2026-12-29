import { useEffect, useRef, useState } from 'react';

import { ELarkOpenOutcome } from '@finny/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { isApiError } from '@/lib';

import {
  AFTER_LOGIN_PATH,
  composeLoginPath,
  getLandingPath,
  LOGIN_PATH,
  LOGIN_REASON_PARAM,
  LOGIN_REASON_SESSION_ENDED,
} from './config';
import { NO_LARK_OPENING } from './lark-opening-context';
import { larkOpeningOptions, sessionOptions } from './queries';
import { leaveSession, setSession } from './session-cache';

import type { ILarkOpeningNote } from './lark-opening-context';

/**
 * Finny opened inside Lark (FIN-04 UC-04). Each load of the page is one opening: Lark says who has
 * it open and the server answers. A session that goes on changes nothing; someone signed in without
 * a password lands where a login would lead; a session that was of someone else has ended, and the
 * login screen shows (A9). A session that runs out while working is one more opening, which signs
 * the person in again at the home page when they still may, without the login screen (A6).
 *
 * `isPending`: the answer is awaited, so nothing of the page shows yet.
 */
export const useLarkOpening = (): { isPending: boolean; note: ILarkOpeningNote } => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pathname, key } = useLocation();
  const [search] = useSearchParams();
  const hasSessionEnded =
    pathname === LOGIN_PATH && search.get(LOGIN_REASON_PARAM) === LOGIN_REASON_SESSION_ENDED;
  // One opening for the load of the page, and one more each time a session that ended leads here.
  const [opening, setOpening] = useState({ round: 0, endedAt: null as string | null });
  if (hasSessionEnded && opening.endedAt !== key) {
    setOpening({ round: opening.round + 1, endedAt: key });
  }
  const { data, error, isPending, dataUpdatedAt, errorUpdatedAt } = useQuery(
    larkOpeningOptions(opening.round),
  );
  const isAfterExpiry = opening.round > 0;

  // Each answer is acted on once: what it leads to is decided where the page was when it came.
  const appliedAt = useRef(0);
  useEffect(() => {
    if (!data || appliedAt.current === dataUpdatedAt) return;
    appliedAt.current = dataUpdatedAt;
    if (data.outcome === ELarkOpenOutcome.Continued) return;
    if (data.outcome === ELarkOpenOutcome.SignedIn) {
      setSession(queryClient, data.user);
      if (pathname !== LOGIN_PATH) return;
      const target = isAfterExpiry
        ? AFTER_LOGIN_PATH
        : getLandingPath(data.user, search.get('next'), AFTER_LOGIN_PATH);
      void navigate(target, {
        replace: true,
        state: data.notice ? { loginNotice: data.notice } : null,
      });
      return;
    }
    // The server ended the session it found, if any: the page forgets it too.
    if (queryClient.getQueryData(sessionOptions.queryKey)) {
      void leaveSession(queryClient, navigate, composeLoginPath(pathname));
    }
  }, [data, dataUpdatedAt, isAfterExpiry, navigate, pathname, queryClient, search]);

  const isPasswordNeeded = data?.outcome === ELarkOpenOutcome.PasswordNeeded;
  return {
    isPending,
    note: {
      hint: isPasswordNeeded ? data.hint : NO_LARK_OPENING.hint,
      ticket: isPasswordNeeded ? data.ticket : null,
      // A lock is told on the login screen (E1); a failed request just shows that screen.
      refusal: isApiError(error) ? { error, at: errorUpdatedAt } : null,
    },
  };
};
