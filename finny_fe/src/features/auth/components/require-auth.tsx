import { Navigate, Outlet, useLocation } from 'react-router';

import { CHANGE_PASSWORD_PATH, composeLoginPath } from '../config';
import { useSessionQuery } from '../hooks';

import type { EUserRole } from '@finny/shared';
import type { ReactNode } from 'react';

interface IRequireAuthProps {
  /** Shown while the session is being read. */
  fallback?: ReactNode;
  /** Only this role gets in. Without it, any signed-in user does. */
  role?: EUserRole;
  /** Shown to a signed-in user who lacks `role`. */
  forbidden?: ReactNode;
}

/**
 * Route guard: guests go to the login page and come back afterwards through ?next=. A user
 * signed in with a temporary password is kept on the change-password page.
 * It only saves the visitor a page they cannot use: the backend checks all of this on every call.
 */
export const RequireAuth = ({ fallback, role, forbidden }: IRequireAuthProps) => {
  const { pathname, search } = useLocation();
  const { data: user, isPending } = useSessionQuery();

  if (isPending) return fallback;
  if (!user) return <Navigate replace to={composeLoginPath(`${pathname}${search}`)} />;
  if (user.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate replace to={CHANGE_PASSWORD_PATH} />;
  }
  if (role && user.role !== role) return forbidden;

  return <Outlet />;
};
