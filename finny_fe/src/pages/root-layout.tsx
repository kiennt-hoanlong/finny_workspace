import { NuqsAdapter } from 'nuqs/adapters/react-router/v8';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { AuthScreen, ListSkeleton } from '@/components/common';
import {
  LarkOpening,
  useSessionEndRedirect,
  useSessionUserMark,
  useWorkingCompanyHeader,
} from '@/features/auth';
import { useHeldAddress } from '@/lib';

/** Placeholder rows where the login form would be. */
const LARK_SPLASH_ROWS = 2;

/** While Lark vouches for who opened the page: the frame of the login page, without its form. */
const LarkSplash = () => {
  const { t } = useTranslation('common');
  return (
    <AuthScreen subtitle={t('auth.openingInLark')} title={t('auth.title')}>
      <ListSkeleton rows={LARK_SPLASH_ROWS} />
    </AuthScreen>
  );
};

/**
 * Above every page: guests get the login page, signed-in users `AppLayout`. What must hold on
 * all of them lives here: the redirect when the session ends, the working company of writes, the
 * user every request is of and the address while leaving a page is asked about. Opened inside
 * Lark, the app first lets Lark say who has it open (FIN-04 UC-04).
 */
export const RootLayout = () => {
  useSessionEndRedirect();
  useWorkingCompanyHeader();
  useSessionUserMark();
  useHeldAddress();

  return (
    <NuqsAdapter>
      <LarkOpening splash={<LarkSplash />}>
        <Outlet />
      </LarkOpening>
    </NuqsAdapter>
  );
};
