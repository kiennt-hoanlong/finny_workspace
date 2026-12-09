import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { LogoutButton } from '@/features/auth';

import styles from './pages.module.css';

/** Placeholder: where a user with a temporary password is kept. The form itself comes with US-05. */
export const ChangePasswordPage = () => {
  const { t } = useTranslation('common');

  return (
    <section className={styles.section}>
      <PageTitle title={t('auth.changePassword.title')} />
      <h1 className={styles.heading}>{t('auth.changePassword.title')}</h1>
      <p>{t('auth.changePassword.description')}</p>
      <div className={styles.fit}>
        <LogoutButton />
      </div>
    </section>
  );
};
