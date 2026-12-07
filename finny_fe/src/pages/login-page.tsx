import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { LoginForm } from '@/features/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@mindra-ui';

import styles from './pages.module.css';

export const LoginPage = () => {
  const { t } = useTranslation('common');

  return (
    <Card className={styles.loginCard}>
      <PageTitle title={t('auth.title')} />
      <CardHeader>
        <CardTitle>
          <h1 className={styles.cardHeading}>{t('auth.title')}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <LoginForm />
      </CardContent>
    </Card>
  );
};
