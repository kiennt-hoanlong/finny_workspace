import { Outlet } from 'react-router';

import { SiteHeader } from '@/components/common';

import styles from './pages.module.css';

/** Frame of the pages seen before signing in (login): no side menu. */
export const GuestLayout = () => (
  <>
    <SiteHeader />
    <main className={styles.main}>
      <Outlet />
    </main>
  </>
);
