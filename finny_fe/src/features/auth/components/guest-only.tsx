import { Navigate, Outlet, useSearchParams } from 'react-router';

import { AFTER_LOGIN_PATH, CHANGE_PASSWORD_PATH, getSafeRedirectPath } from '../config';
import { useSessionQuery } from '../hooks';

/**
 * Keeps signed-in users away from the login page. It does not wait for the session check,
 * so guests see the form immediately.
 */
export const GuestOnly = () => {
  const [searchParams] = useSearchParams();
  const { data: user } = useSessionQuery();

  if (!user) return <Outlet />;
  if (user.mustChangePassword) return <Navigate replace to={CHANGE_PASSWORD_PATH} />;
  return <Navigate replace to={getSafeRedirectPath(searchParams.get('next'), AFTER_LOGIN_PATH)} />;
};
