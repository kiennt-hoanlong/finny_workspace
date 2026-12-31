import { useState } from 'react';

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
import type { TLarkOpenResponse } from './schemas';

/**
 * Finny opened inside Lark (FIN-04 UC-04). Opening the app or a button of a message is one opening:
 * Lark says who has it open and the server answers. A reload is none, and its session goes on. A session that goes on changes nothing; someone signed in without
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
  // Round 0 is the load of the page; there is one more each time a session that ended leads here.
  const [opening, setOpening] = useState({ round: 0, endedAt: null as string | null });
  if (hasSessionEnded && opening.endedAt !== key) {
    setOpening({ round: opening.round + 1, endedAt: key });
  }
  const isAfterExpiry = opening.round > 0;
  const next = search.get('next');

  /**
   * As after a login, the session and the page it leads to are committed together: no guard sees
   * the one without the other and leads somewhere else. Where to is decided by where the page was
   * when the opening began.
   */
  const act = async (answer: TLarkOpenResponse): Promise<void> => {
    if (answer.outcome === ELarkOpenOutcome.Continued) return;
    if (answer.outcome === ELarkOpenOutcome.SignedIn) {
      setSession(queryClient, answer.user);
      if (pathname !== LOGIN_PATH) return;
      const target = isAfterExpiry
        ? AFTER_LOGIN_PATH
        : getLandingPath(answer.user, next, AFTER_LOGIN_PATH);
      await navigate(target, {
        replace: true,
        flushSync: true,
        state: answer.notice ? { loginNotice: answer.notice } : null,
      });
      return;
    }
    // The server ended the session it found, if any: the page forgets it too.
    if (queryClient.getQueryData(sessionOptions.queryKey)) {
      await leaveSession(queryClient, navigate, composeLoginPath(pathname));
    }
  };

  const { data, error, isPending, errorUpdatedAt } = useQuery(
    larkOpeningOptions(opening.round, act),
  );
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
