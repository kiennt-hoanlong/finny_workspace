import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { CompanyRolesSection } from '@/features/role';
import { formatClockTime } from '@/lib';
import { Callout, cn } from '@mindra-ui';

import { formatUserSubtitle } from '../format';
import { useArrivalNotices } from '../hooks';
import { useUserActions } from '../use-user-actions';
import { StandingNoticeTitle } from './standing-notice-title';
import { UserActionButtons } from './user-action-buttons';
import { UserDetailTabs } from './user-detail-tabs';
import { UserInfoCard } from './user-info-card';
import { UserStatusBadge } from './user-status-badge';
import styles from './user.module.css';

import type { IUserDetail } from '@finny/shared';

/**
 * The account page (FIN-01 UC 4.5; Figma 736:330071): name, status and the actions, the
 * temporary locks in force, the result of the last action, then the account's details and its
 * roles by company (UC 4.9; Figma 739:104622), with the change history in a tab beside them. The
 * roles stay on the page of a locked account (QT-10). They are for whoever holds View on FIN-01, as
 * the history is: a director may open the page without it, only to lock in an emergency (QT-10a).
 */
export const UserDetail = ({ user }: { user: IUserDetail }) => {
  const { t, i18n } = useTranslation('user');
  const actions = useUserActions(user, useArrivalNotices());
  const canViewRoles = usePermission(EAuditModule.Fin01, EPermissionAction.View);
  const company = useSessionQuery().data?.activeCompany?.name;
  const formatTime = (iso: string): string => formatClockTime(new Date(iso), i18n.language);

  return (
    <div className={styles.detail}>
      <header className={styles.detailHeader}>
        <h1 className={cn(styles.detailTitle, 'mindra-text-xl-semibold')}>{user.name}</h1>
        <UserStatusBadge status={user.status} />
        <UserActionButtons actions={actions} user={user} />
        <p className={cn(styles.detailEmail, 'mindra-text-sm-regular')}>
          {formatUserSubtitle(user, company)}
        </p>
      </header>
      {user.temporaryLocks.map(({ ip, lockedAt, lockedUntil, failedAttempts }) => (
        <Callout
          key={ip}
          className={styles.wrapCallout}
          title={t('detail.tempLockTitle', { until: formatTime(lockedUntil), ip })}
          tone="warning"
        >
          {t('detail.tempLockText', {
            at: formatTime(lockedAt),
            sessions: user.openSessionCount,
            attempts: failedAttempts,
          })}
        </Callout>
      ))}
      {actions.notices.map(({ tone, text, detail, standings }) => (
        <Callout
          key={text}
          className={styles.wrapCallout}
          title={standings ? <StandingNoticeTitle standings={standings} /> : text}
          tone={tone}
        >
          {detail}
        </Callout>
      ))}
      <UserDetailTabs userId={user.id}>
        <UserInfoCard user={user} />
        {canViewRoles ? <CompanyRolesSection onNotice={actions.report} user={user} /> : null}
      </UserDetailTabs>
    </div>
  );
};
