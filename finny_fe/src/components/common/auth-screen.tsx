import { useTranslation } from 'react-i18next';

import { APP_NAME } from '@/constants';

import styles from './auth-screen.module.css';
import { LocaleSwitcher } from './locale-switcher';
import { PageTitle } from './page-title';

import type { ReactNode } from 'react';

interface IAuthScreenProps {
  title: string;
  subtitle?: string;
  /** The form of the screen. */
  children: ReactNode;
}

/**
 * The screens outside the frame of the app: the login and the change of a temporary password
 * (Figma 736:345715). The brand beside the form on Desktop, the form alone below that.
 */
export const AuthScreen = ({ title, subtitle, children }: IAuthScreenProps) => {
  const { t } = useTranslation('common');

  return (
    <div className={styles.screen}>
      <PageTitle title={title} />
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
            <h1 className={styles.title}>{title}</h1>
            {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
};
