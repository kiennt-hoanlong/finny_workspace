import { Navigate, Outlet, useLocation } from 'react-router';

import { LOGIN_PATH } from '../config';
import { useSessionQuery } from '../hooks';

import type { ReactNode } from 'react';

/** Route guard: guests go to the login page and come back afterwards through ?next=. */
export const RequireAuth = ({ fallback }: { fallback?: ReactNode }) => {
  const { pathname, search } = useLocation();
  const { data: user, isPending } = useSessionQuery();

  if (isPending) return fallback;
  if (user) return <Outlet />;

  const query = new URLSearchParams({ next: `${pathname}${search}` });
  return <Navigate replace to={`${LOGIN_PATH}?${query.toString()}`} />;
};
