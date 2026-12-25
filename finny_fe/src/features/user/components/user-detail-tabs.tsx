import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePermission } from '@/features/access';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@mindra-ui';

import { UserHistory } from './user-history';
import styles from './user.module.css';

import type { ReactNode } from 'react';

const INFO_TAB = 'info';
const HISTORY_TAB = 'history';

interface IUserDetailTabsProps {
  userId: string;
  /** What "Thông tin chung" shows. */
  children: ReactNode;
}

/**
 * "Thông tin chung" and "Lịch sử thay đổi" of the account page (Figma 1474:196180). The history is
 * for whoever holds View on FIN-01: a director who opens the page without it, only to lock in an
 * emergency (QT-10a), sees the details without tabs.
 */
export const UserDetailTabs = ({ userId, children }: IUserDetailTabsProps) => {
  const { t } = useTranslation('user');
  const canSeeHistory = usePermission(EAuditModule.Fin01, EPermissionAction.View);
  const [tab, setTab] = useState(INFO_TAB);

  if (!canSeeHistory) return children;
  return (
    <Tabs className={styles.detail} defaultValue={INFO_TAB} onValueChange={setTab} value={tab}>
      <TabsList variant="line">
        <TabsTrigger value={INFO_TAB}>{t('detail.infoTab')}</TabsTrigger>
        <TabsTrigger value={HISTORY_TAB}>{t('detail.historyTab')}</TabsTrigger>
      </TabsList>
      <TabsContent className={styles.detail} value={INFO_TAB}>
        {children}
      </TabsContent>
      <TabsContent value={HISTORY_TAB}>
        {/* Read each time the tab is opened, and only then. */}
        {tab === HISTORY_TAB ? <UserHistory id={userId} /> : null}
      </TabsContent>
    </Tabs>
  );
};
