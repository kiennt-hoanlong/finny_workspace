import { NuqsAdapter } from 'nuqs/adapters/react-router/v8';
import { Outlet } from 'react-router';

import { useSessionEndRedirect, useWorkingCompanyHeader } from '@/features/auth';

/**
 * Above every page: guests get the login page, signed-in users `AppLayout`. What must hold on
 * all of them lives here: the redirect when the session ends and the working company of writes.
 */
export const RootLayout = () => {
  useSessionEndRedirect();
  useWorkingCompanyHeader();

  return (
    <NuqsAdapter>
      <Outlet />
    </NuqsAdapter>
  );
};
