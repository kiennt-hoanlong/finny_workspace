import { NuqsAdapter } from 'nuqs/adapters/react-router/v8';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { SiteHeader } from '@/components/common';
import { useNavigation } from '@/features/access';
import {
  CompanySwitcher,
  LoginNotice,
  UserMenu,
  useSessionEndRedirect,
  useWorkingCompanyHeader,
  WorkingCompanyNotice,
} from '@/features/auth';

import styles from './pages.module.css';

export const RootLayout = () => {
  const { t } = useTranslation('common');
  useSessionEndRedirect();
  useWorkingCompanyHeader();
  const links = useNavigation().map(({ path, labelKey }) => ({ path, label: t(labelKey) }));

  return (
    <NuqsAdapter>
      <SiteHeader actions={<UserMenu />} entity={<CompanySwitcher />} links={links} />
      <main className={styles.main}>
        <LoginNotice />
        <WorkingCompanyNotice />
        <Outlet />
      </main>
    </NuqsAdapter>
  );
};
