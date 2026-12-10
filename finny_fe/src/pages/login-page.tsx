import { useTranslation } from 'react-i18next';

import { LocaleSwitcher, PageTitle } from '@/components/common';
import { APP_NAME } from '@/constants';
import { LoginForm } from '@/features/auth';

import styles from './login-page.module.css';

export const LoginPage = () => {
  const { t } = useTranslation('common');

  return (
    <div className={styles.screen}>
      <PageTitle title={t('auth.title')} />
      <aside className={styles.brandPanel}>
        <p className={styles.brandName}>{APP_NAME}</p>
        <div className={styles.tagline}>
          <p className={styles.taglineTitle}>{t('auth.brand.tagline')}</p>
          <p>{t('auth.brand.description')}</p>
        </div>
        <p className={styles.copyright}>{t('auth.brand.copyright')}</p>
      </aside>
      <main className={styles.formArea}>
        <div className={styles.locale}>
          <LocaleSwitcher />
        </div>
        <div className={styles.form}>
          <p className={styles.formBrand}>{APP_NAME}</p>
          <div className={styles.heading}>
            <h1 className={styles.title}>{t('auth.title')}</h1>
            <p className={styles.subtitle}>{t('auth.subtitle')}</p>
          </div>
          <LoginForm />
        </div>
      </main>
    </div>
  );
};
