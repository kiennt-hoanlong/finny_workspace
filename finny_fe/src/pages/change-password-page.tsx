import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';

import styles from './pages.module.css';

/**
 * Placeholder: where a user with a temporary password is kept. The form itself comes with US-05;
 * until then the way out is the logout of the account menu.
 */
export const ChangePasswordPage = () => {
  const { t } = useTranslation('common');

  return (
    <section className={styles.section}>
      <PageTitle title={t('auth.changePassword.title')} />
      <h1 className={styles.heading}>{t('auth.changePassword.title')}</h1>
      <p>{t('auth.changePassword.description')}</p>
    </section>
  );
};
