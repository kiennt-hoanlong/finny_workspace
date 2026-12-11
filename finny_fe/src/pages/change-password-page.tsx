import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { ChangePasswordForm, useSessionQuery } from '@/features/auth';
import { cn } from '@mindra-ui';

import styles from './change-password-page.module.css';

/** FIN-01 UC 4.2, the change-password flow (Figma 146:909). */
export const ChangePasswordPage = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();

  return (
    <section className={styles.page}>
      <PageTitle title={t('auth.changePassword.title')} />
      <header className={styles.heading}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
          {t('auth.changePassword.title')}
        </h1>
        <p className={cn(styles.email, 'mindra-text-sm-regular')}>{user?.email}</p>
      </header>
      <ChangePasswordForm />
    </section>
  );
};
