import { NuqsAdapter } from 'nuqs/adapters/react-router/v8';
import { Outlet } from 'react-router';

import { SiteHeader } from '@/components/common';
import { LoginNotice, UserMenu, useSessionEndRedirect } from '@/features/auth';

import styles from './pages.module.css';

export const RootLayout = () => {
  useSessionEndRedirect();

  return (
    <NuqsAdapter>
      <SiteHeader actions={<UserMenu />} />
      <main className={styles.main}>
        <LoginNotice />
        <Outlet />
      </main>
    </NuqsAdapter>
  );
};
