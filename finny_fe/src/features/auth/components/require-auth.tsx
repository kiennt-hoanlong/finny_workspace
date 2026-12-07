import { Navigate, Outlet, useLocation } from 'react-router';

import { LOGIN_PATH } from '../config';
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
 * Route guard: guests go to the login page and come back afterwards through ?next=.
 * It only saves the visitor a page they cannot use: the backend checks the role on every call.
 */
export const RequireAuth = ({ fallback, role, forbidden }: IRequireAuthProps) => {
  const { pathname, search } = useLocation();
  const { data: user, isPending } = useSessionQuery();

  if (isPending) return fallback;
  if (!user) {
    const query = new URLSearchParams({ next: `${pathname}${search}` });
    return <Navigate replace to={`${LOGIN_PATH}?${query.toString()}`} />;
  }
  if (role && user.role !== role) return forbidden;

  return <Outlet />;
};
