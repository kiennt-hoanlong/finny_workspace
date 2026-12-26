import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';

import { useMyProfileQuery } from '../hooks';
import { ProfileAccountForm } from './profile-account-form';
import { ProfileAccountSummary } from './profile-account-summary';
import { ProfileCard } from './profile-card';
import { ProfileEmployments } from './profile-employments';
import { ProfilePersonalData } from './profile-personal-data';
import { ProfileRoles } from './profile-roles';
import { ProfileSessionTable } from './profile-session-table';
import { ProfileSessions } from './profile-sessions';
import styles from './profile.module.css';

import type { IMyProfileProps } from '../types';

/**
 * The blocks of "Hồ sơ của tôi" (FIN-01 UC 4.2), in the order of its wireframe. Someone who resigned
 * everywhere has nothing to save and no session to end (QT-43.4 e); the payroll account of their
 * records keeps its requests (TASK-1353).
 */
export const MyProfile = ({ loading, renderError }: IMyProfileProps) => {
  const { t } = useTranslation('profile');
  const { data: user } = useSessionQuery();
  const query = useMyProfileQuery();

  const handleRetry = (): void => {
    void query.refetch();
  };

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({ onRetry: handleRetry, requestId });
  }

  const profile = query.data;
  const isReadOnly = user?.hasResigned === true;
  return (
    <div className={styles.profile}>
      {isReadOnly ? (
        <ProfileAccountSummary profile={profile} />
      ) : (
        <ProfileAccountForm profile={profile} />
      )}
      <div className={styles.columns}>
        <ProfileEmployments employments={profile.employments} />
        <ProfileRoles custodianOf={profile.custodianOf} roles={profile.roles} />
        {/* Someone who resigned everywhere still asks for their payroll account here (TASK-1353). */}
        <ProfilePersonalData personalData={profile.personalData} />
      </div>
      {isReadOnly ? (
        <ProfileCard title={t('sessions.title')}>
          <ProfileSessionTable sessions={profile.sessions} />
        </ProfileCard>
      ) : (
        <ProfileSessions sessions={profile.sessions} />
      )}
    </div>
  );
};
