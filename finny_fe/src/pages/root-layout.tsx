import { NuqsAdapter } from 'nuqs/adapters/react-router/v8';
import { Outlet } from 'react-router';

import { SiteHeader } from '@/components/common';
import { UserMenu } from '@/features/auth';

import styles from './pages.module.css';

export const RootLayout = () => (
  <NuqsAdapter>
    <SiteHeader actions={<UserMenu />} />
    <main className={styles.main}>
      <Outlet />
    </main>
  </NuqsAdapter>
);
