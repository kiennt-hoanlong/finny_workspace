import { useState } from 'react';

import { useLogoutMutation } from '@/features/auth';

import { useEndReviewSessionMutation } from './hooks';

import type { IReviewSession } from '@finny/shared';

/** A session just ended, and when, for the sentence of Bảng 3.6 (Figma 739:105164). */
export interface IEndedSession {
  session: IReviewSession;
  endedAt: string;
}

/**
 * "Kết thúc" on the sessions tab (UC 4.12, luồng kết thúc phiên). The session in use is asked
 * about first (K1c) and, once ended, the user is logged out as by "Đăng xuất" (4.1).
 */
export const useEndReviewSession = () => {
  const endMutation = useEndReviewSessionMutation();
  const logoutMutation = useLogoutMutation();
  const [ownSession, setOwnSession] = useState<IReviewSession | null>(null);
  const [ended, setEnded] = useState<IEndedSession | null>(null);

  const endOther = (session: IReviewSession): void => {
    setEnded(null);
    endMutation.mutate(session, {
      onSuccess: () => setEnded({ session, endedAt: new Date().toISOString() }),
    });
  };

  const requestEnd = (session: IReviewSession): void => {
    if (session.isCurrent) setOwnSession(session);
    else endOther(session);
  };

  const confirmOwn = (): void => {
    if (!ownSession) return;
    endMutation.mutate(ownSession, {
      onSuccess: () => logoutMutation.mutate(),
      onSettled: () => setOwnSession(null),
    });
  };

  return {
    ownSession,
    ended,
    error: endMutation.error,
    isPending: endMutation.isPending || logoutMutation.isPending,
    requestEnd,
    confirmOwn,
    cancelOwn: () => setOwnSession(null),
  };
};
