import { useTranslation } from 'react-i18next';
import { NavLink, useLocation, useNavigate } from 'react-router';

import { BREAKPOINT_QUERIES, cn, Select, SelectOption, useMediaQuery } from '@mindra-ui';

import { useAdminTabs } from '../hooks';
import styles from './admin-tabs.module.css';

import type { ChangeEvent } from 'react';

import type { IAdminTab } from '@/constants';

const isUnder = (pathname: string, { path }: IAdminTab): boolean =>
  pathname === path || pathname.startsWith(`${path}/`);

/**
 * The "Quản trị" tab bar over the administration screens (Figma 739:96211, 736:295173): one tab
 * per built screen the user may view. A desktop shows the tabs; a tablet and a phone a select
 * "Quản trị › <screen>" (Figma 736:295490).
 */
export const AdminTabs = () => {
  const { t } = useTranslation('common');
  const tabs = useAdminTabs();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  const current = tabs.find((tab) => isUnder(pathname, tab));

  const handleChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    void navigate(event.target.value);
  };

  if (tabs.length === 0) return null;
  if (!isDesktop) {
    return (
      <Select
        aria-label={t('admin.title')}
        className={styles.select}
        onChange={handleChange}
        value={current?.path ?? ''}
      >
        {tabs.map((tab) => (
          <SelectOption key={tab.id} value={tab.path}>
            {t('admin.tabOption', { tab: t(tab.labelKey) })}
          </SelectOption>
        ))}
      </Select>
    );
  }
  return (
    <nav aria-label={t('admin.title')} className={styles.tabs}>
      {tabs.map((tab) => (
        <NavLink
          key={tab.id}
          className={({ isActive }) => cn(styles.tab, isActive && styles.active)}
          to={tab.path}
        >
          {t(tab.labelKey)}
        </NavLink>
      ))}
    </nav>
  );
};
