import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { LocaleSwitcher } from './locale-switcher';
import styles from './site-header.module.css';

import type { ReactNode } from 'react';

/** `actions` is the slot for feature UI (user menu), so this component stays feature-agnostic. */
export const SiteHeader = ({ actions }: { actions?: ReactNode }) => {
  const { t } = useTranslation('common');

  return (
    <header className={styles.header}>
      <nav className={styles.nav}>
        <Link to="/">{t('nav.home')}</Link>
        <Link to="/products">{t('nav.products')}</Link>
      </nav>
      <div className={styles.actions}>
        {actions}
        <LocaleSwitcher />
      </div>
    </header>
  );
};
