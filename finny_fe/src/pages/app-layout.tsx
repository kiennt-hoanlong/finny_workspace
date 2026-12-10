import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router';

import { AppSidebar, LocaleSwitcher } from '@/components/common';
import { APP_NAME } from '@/constants';
import { UserMenu } from '@/features/auth';
import { AppHeader, BREAKPOINT_QUERIES, SidebarDrawer, useMediaQuery } from '@mindra-ui';

import styles from './app-layout.module.css';

import type { TSidebarMode } from '@mindra-ui';

/**
 * Frame of every signed-in page (Figma app frame): the sidebar at full height, then the header
 * above the page. The sidebar starts expanded on Desktop and collapsed on Tablet; on Mobile the
 * header's menu button opens it as a drawer.
 */
export const AppLayout = () => {
  const { t } = useTranslation('common');
  const location = useLocation();
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  const [chosenMode, setChosenMode] = useState<TSidebarMode>();
  // The drawer belongs to the location it was opened on: following one of its links closes it.
  const [drawerLocationKey, setDrawerLocationKey] = useState<string>();

  const mode = chosenMode ?? (isDesktop ? 'expanded' : 'collapsed');
  const isDrawerOpen = !isTablet && drawerLocationKey === location.key;

  return (
    <div className={styles.frame}>
      {isTablet ? (
        <AppSidebar
          className={styles.sidebar}
          mode={mode}
          onToggleMode={() => setChosenMode(mode === 'expanded' ? 'collapsed' : 'expanded')}
        />
      ) : null}
      <div className={styles.column}>
        <AppHeader
          account={<UserMenu />}
          actions={<LocaleSwitcher />}
          brand={APP_NAME}
          menuLabel={t('sidebar.open')}
          onMenuClick={isTablet ? undefined : () => setDrawerLocationKey(location.key)}
        />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
      <SidebarDrawer
        label={t('sidebar.label')}
        onOpenChange={(open) => setDrawerLocationKey(open ? location.key : undefined)}
        open={isDrawerOpen}
      >
        <AppSidebar mode="expanded" />
      </SidebarDrawer>
    </div>
  );
};
