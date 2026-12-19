import { isApiError } from '@/lib';

import { useMyProfileQuery } from '../hooks';
import { ProfileAccountForm } from './profile-account-form';
import { ProfileEmployments } from './profile-employments';
import { ProfilePersonalData } from './profile-personal-data';
import { ProfileRoles } from './profile-roles';
import { ProfileSessions } from './profile-sessions';
import styles from './profile.module.css';

import type { IMyProfileProps } from '../types';

/** The blocks of "Hồ sơ của tôi" (FIN-01 UC 4.2), in the order of its wireframe. */
export const MyProfile = ({ loading, renderError }: IMyProfileProps) => {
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
  return (
    <div className={styles.profile}>
      <ProfileAccountForm profile={profile} />
      <div className={styles.columns}>
        <ProfileEmployments employments={profile.employments} />
        <ProfileRoles custodianOf={profile.custodianOf} roles={profile.roles} />
        <ProfilePersonalData personalData={profile.personalData} />
      </div>
      <ProfileSessions sessions={profile.sessions} />
    </div>
  );
};
