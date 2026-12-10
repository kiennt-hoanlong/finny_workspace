import { APP_NAME } from '@/constants';

import { LocaleSwitcher } from './locale-switcher';
import styles from './site-header.module.css';

/** Header of the pages seen before signing in: the app name and the language switch. */
export const SiteHeader = () => (
  <header className={styles.header}>
    <span className={styles.brand}>{APP_NAME}</span>
    <LocaleSwitcher />
  </header>
);
