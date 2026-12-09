import { Link } from 'react-router';

import { LocaleSwitcher } from './locale-switcher';
import styles from './site-header.module.css';

import type { ReactNode } from 'react';

export interface ISiteHeaderLink {
  path: string;
  label: string;
}

interface ISiteHeaderProps {
  links: ISiteHeaderLink[];
  entity?: ReactNode;
  actions?: ReactNode;
}

/** `entity` and `actions` are slots for feature UI, so this component stays feature-agnostic. */
export const SiteHeader = ({ links, entity, actions }: ISiteHeaderProps) => (
  <header className={styles.header}>
    <div className={styles.start}>
      {entity}
      <nav className={styles.nav}>
        {links.map(({ path, label }) => (
          <Link key={path} to={path}>
            {label}
          </Link>
        ))}
      </nav>
    </div>
    <div className={styles.actions}>
      {actions}
      <LocaleSwitcher />
    </div>
  </header>
);
