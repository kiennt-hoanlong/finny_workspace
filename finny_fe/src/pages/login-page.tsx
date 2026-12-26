import { useTranslation } from 'react-i18next';

import { AuthScreen } from '@/components/common';
import { LoginForm } from '@/features/auth';

export const LoginPage = () => {
  const { t } = useTranslation('common');

  return (
    <AuthScreen subtitle={t('auth.subtitle')} title={t('auth.title')}>
      <LoginForm />
    </AuthScreen>
  );
};
