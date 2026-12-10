import { NuqsAdapter } from 'nuqs/adapters/react-router/v8';
import { Outlet } from 'react-router';

/** Above both frames: guests get `GuestLayout`, signed-in users `AppLayout`. */
export const RootLayout = () => (
  <NuqsAdapter>
    <Outlet />
  </NuqsAdapter>
);
