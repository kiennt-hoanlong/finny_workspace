import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router';

import { AppSidebar, LocaleSwitcher, ReloadFailureNotice } from '@/components/common';
import { APP_NAME } from '@/constants';
import { useSidebarModules } from '@/features/access';
import { AuditExportNotices } from '@/features/audit-export';
import {
  CompanySwitcher,
  LoginNotice,
  PasswordChangeGate,
  useRefusedReads,
  UserMenu,
  WorkingCompanyNotice,
} from '@/features/auth';
import { PendingApprovalsMenuItem, usePendingApprovalCount } from '@/features/pending-approval';
import { AppHeader, BREAKPOINT_QUERIES, SidebarDrawer, useMediaQuery } from '@mindra-ui';

import styles from './app-layout.module.css';

import type { TSidebarMode } from '@mindra-ui';

/**
 * Frame of every signed-in page (Figma app frame): the sidebar at full height, then the header
 * above the page. The sidebar starts expanded on Desktop and collapsed on Tablet; on Mobile the
 * header's menu button opens it as a drawer. It lists the modules the user may open at the
 * working company. Above the page go the notices of the login, of the working company and
 * of a reload that failed.
 * What the server refuses to a page is told here, to the menu and to the page alike.
 */
export const AppLayout = () => {
  const { t } = useTranslation(['common', 'pendingApproval']);
  const location = useLocation();
  const modules = useSidebarModules();
  const approvalCount = usePendingApprovalCount();
  useRefusedReads();
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  const [chosenMode, setChosenMode] = useState<TSidebarMode>();
  // The drawer belongs to the location it was opened on: following one of its links closes it.
  const [drawerLocationKey, setDrawerLocationKey] = useState<string>();

  const mode = chosenMode ?? (isDesktop ? 'expanded' : 'collapsed');
  const isDrawerOpen = !isTablet && drawerLocationKey === location.key;

  const approvalBadge = approvalCount
    ? {
        count: approvalCount,
        label: t('accountBadge', { ns: 'pendingApproval', count: approvalCount }),
      }
    : undefined;

  return (
    <div className={styles.frame}>
      {/* Above the pages: an export goes on, and tells its outcome, whatever page is open. */}
      <AuditExportNotices />
      {isTablet ? (
        <AppSidebar
          className={styles.sidebar}
          mode={mode}
          modules={modules}
          onToggleMode={() => setChosenMode(mode === 'expanded' ? 'collapsed' : 'expanded')}
        />
      ) : null}
      <div className={styles.column}>
        <AppHeader
          actions={<LocaleSwitcher />}
          brand={APP_NAME}
          entity={<CompanySwitcher />}
          menuLabel={t('sidebar.open')}
          onMenuClick={isTablet ? undefined : () => setDrawerLocationKey(location.key)}
          account={
            <UserMenu badge={approvalBadge}>
              <PendingApprovalsMenuItem />
            </UserMenu>
          }
        />
        <main className={styles.main}>
          <div className={styles.content}>
            <LoginNotice />
            <WorkingCompanyNotice />
            <ReloadFailureNotice />
            <PasswordChangeGate>
              <Outlet />
            </PasswordChangeGate>
          </div>
        </main>
      </div>
      <SidebarDrawer
        label={t('sidebar.label')}
        onOpenChange={(open) => setDrawerLocationKey(open ? location.key : undefined)}
        open={isDrawerOpen}
      >
        <AppSidebar mode="expanded" modules={modules} />
      </SidebarDrawer>
    </div>
  );
};
