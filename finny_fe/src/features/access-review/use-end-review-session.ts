import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';

import { useLogoutMutation } from '@/features/auth';
import { hasErrorCode } from '@/lib';

import { useEndReviewSessionMutation } from './hooks';

import type { IReviewSession } from '@finny/shared';

/** A session just ended, and when, for the sentence of Bảng 3.6 (Figma 739:105164). */
export interface IEndedSession {
  session: IReviewSession;
  endedAt: string;
}

/**
 * "Kết thúc" on the sessions tab (UC 4.12, luồng kết thúc phiên): the session is asked about, and
 * ended once the viewer agrees. Ending the one in use logs them out as by "Đăng xuất" (4.1, K1c).
 */
export const useEndReviewSession = () => {
  const endMutation = useEndReviewSessionMutation();
  const logoutMutation = useLogoutMutation();
  const [asked, setAsked] = useState<IReviewSession | null>(null);
  const [ended, setEnded] = useState<IEndedSession | null>(null);

  const ask = (session: IReviewSession): void => {
    endMutation.reset();
    setEnded(null);
    setAsked(session);
  };

  const cancel = (): void => {
    endMutation.reset();
    setAsked(null);
  };

  const confirm = (): void => {
    if (!asked) return;
    endMutation.mutate(asked, {
      onSuccess: () => {
        setAsked(null);
        if (asked.isCurrent) logoutMutation.mutate();
        else setEnded({ session: asked, endedAt: new Date().toISOString() });
      },
      onError: (error) => {
        // Nothing left to ask about: the page says it.
        if (hasErrorCode(error, EApiErrorCode.SessionNotFound)) setAsked(null);
      },
    });
  };

  return {
    asked,
    ended,
    error: endMutation.error,
    isPending: endMutation.isPending || logoutMutation.isPending,
    ask,
    cancel,
    confirm,
  };
};
