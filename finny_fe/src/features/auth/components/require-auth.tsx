import { useCallback, useState } from 'react';

import { Navigate, Outlet, useLocation } from 'react-router';

import { ToastProvider } from '@mindra-ui';

import {
  CHANGE_PASSWORD_PATH,
  composeLoginPath,
  isOpenWithoutCompany,
  PROFILE_PATH,
} from '../config';
import { useSessionQuery } from '../hooks';
import { RefusalContext } from '../refusal-context';
import { useResignedSession } from '../use-resigned-session';
import { useSessionEndNote } from '../use-session-end';
import { NoPermissionDialog } from './no-permission-dialog';

import type { ReactNode } from 'react';

interface IRequireAuthProps {
  /**
   * Mounted beside the redirect to the profile, while the address is still the one the user opened:
   * tells the server of it. Left out when the page was in use as they were found to have resigned,
   * whose refused request the server has logged. Passed in, since `features/access` builds on this
   * feature.
   */
  refusalReport?: ReactNode;
}

/**
 * Route guard: guests go to the login page and come back afterwards through ?next=. When a session
 * ended in this tab, by logging out or otherwise, the login page says so (6a): that is where Back
 * leads, and a page loaded after the session ended.
 * Someone who resigned everywhere is kept on their profile (FIN-01 UC 4.1, 5c), before anything else
 * is asked of them; a user signed in with a temporary password on the change-password page. A user without a
 * role at any company goes from any other page to their profile, where a dialog says why (5b).
 * The page of someone just found to have resigned is taken down at once, with what it was asking or
 * telling: a question about cells not saved cannot hold the way to the profile, and its toasts go
 * with it, so that only the sentence of the profile is read (issue #121). For everyone else a toast
 * stays while they move between the pages, and ends where this guard does, at the login page.
 * A page that turns out closed to the user opens the same dialog through `useShowRefusal`, as it
 * leads to the home page.
 * It only saves the visitor a page they cannot use: the backend checks all of this on every call.
 */
export const RequireAuth = ({ refusalReport }: IRequireAuthProps) => {
  const { isLimitedHere } = useResignedSession();
  const { pathname, search } = useLocation();
  const { data: user, isPending } = useSessionQuery();
  // In memory only, so that a reload or Back does not show the dialog again.
  const [isRefusalShown, setIsRefusalShown] = useState(false);
  const sessionEnd = useSessionEndNote();
  const showRefusal = useCallback(() => setIsRefusalShown(true), []);

  if (isPending) return null;
  if (!user) {
    const loginPath = composeLoginPath(`${pathname}${search}`, sessionEnd?.reason);
    return (
      <Navigate replace state={sessionEnd ? { email: sessionEnd.email } : null} to={loginPath} />
    );
  }
  if (user.hasResigned) {
    if (pathname === PROFILE_PATH) return <Outlet />;
    return (
      <>
        {isLimitedHere ? null : refusalReport}
        <Navigate replace to={PROFILE_PATH} />
      </>
    );
  }
  if (user.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate replace to={CHANGE_PASSWORD_PATH} />;
  }
  if (user.activeCompany === null && !isOpenWithoutCompany(pathname)) {
    if (!isRefusalShown) setIsRefusalShown(true);
    return (
      <>
        {refusalReport}
        <Navigate replace to={PROFILE_PATH} />
      </>
    );
  }

  return (
    <ToastProvider>
      <RefusalContext value={showRefusal}>
        <Outlet />
      </RefusalContext>
      {isRefusalShown ? <NoPermissionDialog onClose={() => setIsRefusalShown(false)} /> : null}
    </ToastProvider>
  );
};
