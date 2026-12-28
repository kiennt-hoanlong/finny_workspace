import { useTranslation } from 'react-i18next';

import { AuthScreen } from '@/components/common';
import { SessionUserChangedNotice } from '@/features/auth';

/** In the place of the whole frame, at any address, once someone else has logged in (US-17). */
export const SessionUserChangedPage = () => {
  const { t } = useTranslation('common');

  return (
    <AuthScreen title={t('auth.title')}>
      <SessionUserChangedNotice />
    </AuthScreen>
  );
};
