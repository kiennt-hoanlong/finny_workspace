import { Navigate, useLocation } from 'react-router';

import { CHANGE_PASSWORD_PATH } from '../config';
import { usePasswordChangeRequired, useSessionQuery } from '../hooks';

import type { ReactNode } from 'react';

/**
 * Keeps a user signed in with a temporary password on the change-password page, whatever screen
 * they open, the public ones included (FIN-01 UC 4.2, 1a). That page is outside this frame and
 * carries the notice. Someone who resigned everywhere is not asked to change it: they keep to their profile.
 */
export const PasswordChangeGate = ({ children }: { children: ReactNode }) => {
  usePasswordChangeRequired();
  const { pathname } = useLocation();
  const { data: user } = useSessionQuery();

  if (user?.mustChangePassword && !user.hasResigned && pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate replace to={CHANGE_PASSWORD_PATH} />;
  }
  return children;
};
