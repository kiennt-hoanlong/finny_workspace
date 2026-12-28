import { NuqsAdapter } from 'nuqs/adapters/react-router/v8';
import { Outlet } from 'react-router';

import {
  useSessionEndRedirect,
  useSessionUserMark,
  useWorkingCompanyHeader,
} from '@/features/auth';

/**
 * Above every page: guests get the login page, signed-in users `AppLayout`. What must hold on
 * all of them lives here: the redirect when the session ends, the working
 * company of writes and the user every request is of.
 */
export const RootLayout = () => {
  useSessionEndRedirect();
  useWorkingCompanyHeader();
  useSessionUserMark();

  return (
    <NuqsAdapter>
      <Outlet />
    </NuqsAdapter>
  );
};
