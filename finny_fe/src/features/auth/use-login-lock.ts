import { useEffect, useState } from 'react';

import { normalizeEmail } from '@finny/shared';

import { getLoginErrorText } from './format';

interface ILoginLockInput {
  error: unknown;
  attemptedAt: number;
  /** The email the refused attempt was sent with. */
  attemptedEmail: string | undefined;
  /** The email in the field now. */
  email: string;
}

/**
 * True while the email in the field is the one the last attempt found locked (FIN-01 UC 4.1, 3c):
 * the lock holds for that pair of email and IP address only, so another email may still be tried.
 * Turns false by itself when the lock ends.
 */
export const useIsLoginLocked = ({
  error,
  attemptedAt,
  attemptedEmail,
  email,
}: ILoginLockInput): boolean => {
  const { lockedUntil } = getLoginErrorText(error, attemptedAt);
  const endsAt = lockedUntil?.getTime() ?? null;
  const [endedAt, setEndedAt] = useState<number | null>(null);

  useEffect(() => {
    if (endsAt === null) return undefined;
    const timer = setTimeout(() => setEndedAt(endsAt), Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(timer);
  }, [endsAt]);

  if (endsAt === null || endedAt === endsAt || attemptedEmail === undefined) return false;
  return normalizeEmail(email) === normalizeEmail(attemptedEmail);
};
