import { useTranslation } from 'react-i18next';

import { formatCompanyLabel } from '@/features/auth';

import { formatProfileTime } from '../format';
import { ProfileCard } from './profile-card';
import { ProfileReadOnlyField } from './profile-read-only-field';
import styles from './profile.module.css';

import type { IMyProfile } from '@finny/shared';

/**
 * The account block for someone who may only look at their profile (FIN-01 QT-43.4 e): the fields of
 * `ProfileAccountForm`, none of which can be changed, and no button (mục 6 dòng 11).
 */
export const ProfileAccountSummary = ({ profile }: { profile: IMyProfile }) => {
  const { t } = useTranslation('profile');
  const defaultCompany = profile.selectableCompanies.find(
    ({ id }) => id === profile.defaultCompanyId,
  );

  return (
    <ProfileCard title={t('account.title')}>
      <div className={styles.cardBody}>
        <div className={styles.fields}>
          <ProfileReadOnlyField
            id="profile-email"
            label={t('account.email')}
            value={profile.email}
          />
          <ProfileReadOnlyField id="profile-name" label={t('account.name')} value={profile.name} />
          <ProfileReadOnlyField
            id="profile-phone"
            label={t('account.phone')}
            value={profile.phone ?? ''}
          />
          <ProfileReadOnlyField
            id="profile-default-company"
            label={t('account.defaultCompany')}
            value={defaultCompany ? formatCompanyLabel(defaultCompany) : ''}
          />
          <ProfileReadOnlyField
            id="profile-previous-login"
            label={t('account.previousLogin')}
            value={
              profile.previousLoginAt
                ? formatProfileTime(profile.previousLoginAt)
                : t('account.noPreviousLogin')
            }
          />
        </div>
      </div>
    </ProfileCard>
  );
};
