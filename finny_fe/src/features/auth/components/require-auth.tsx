import { Navigate, Outlet, useLocation } from 'react-router';

import { CHANGE_PASSWORD_PATH, composeLoginPath } from '../config';
import { useSessionQuery } from '../hooks';

/**
 * Route guard: guests go to the login page and come back afterwards through ?next=. A user
 * signed in with a temporary password is kept on the change-password page.
 * It only saves the visitor a page they cannot use: the backend checks all of this on every call.
 */
export const RequireAuth = () => {
  const { pathname, search } = useLocation();
  const { data: user, isPending } = useSessionQuery();

  if (isPending) return null;
  if (!user) return <Navigate replace to={composeLoginPath(`${pathname}${search}`)} />;
  if (user.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate replace to={CHANGE_PASSWORD_PATH} />;
  }

  return <Outlet />;
};
