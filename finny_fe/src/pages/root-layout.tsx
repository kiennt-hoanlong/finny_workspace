import { NuqsAdapter } from 'nuqs/adapters/react-router/v8';
import { Outlet } from 'react-router';

import {
  useSessionEndRedirect,
  useSessionUserMark,
  useWorkingCompanyHeader,
} from '@/features/auth';
import { useHeldAddress } from '@/lib';

/**
 * Above every page: guests get the login page, signed-in users `AppLayout`. What must hold on
 * all of them lives here: the redirect when the session ends, the working company of writes, the
 * user every request is of and the address while leaving a page is asked about.
 */
export const RootLayout = () => {
  useSessionEndRedirect();
  useWorkingCompanyHeader();
  useSessionUserMark();
  useHeldAddress();

  return (
    <NuqsAdapter>
      <Outlet />
    </NuqsAdapter>
  );
};
