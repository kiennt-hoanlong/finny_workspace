import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatLarkAccount } from '@/features/lark-link';
import { ProfileCard } from '@/features/profile';
import { cn } from '@mindra-ui';

import { formatUserTime } from '../format';
import styles from './user.module.css';

import type { IUserDetail } from '@finny/shared';

/**
 * Card "Thông tin" of the account page (Figma 739:87771): phone, default company, department at
 * the working company, the last login and the linked Lark account (FIN-01 UC 4.5). Under the values, the grey line that stands where a
 * delete button would be (FIN-01 UC 4.5, 1b).
 */
export const UserInfoCard = ({ user }: { user: IUserDetail }) => {
  const { t } = useTranslation('user');
  const { t: tLark } = useTranslation('larkLink');
  const company = useSessionQuery().data?.activeCompany?.name;
  const defaultCompany = user.selectableCompanies.find(({ id }) => id === user.defaultCompanyId);
  // Figma 736:328999: an account without a role has nothing to choose a default from yet.
  const noDefaultCompany =
    user.selectableCompanies.length === 0 ? t('detail.defaultCompanyLater') : null;
  const items = [
    { label: t('detail.phone'), value: user.phone },
    { label: t('detail.defaultCompany'), value: defaultCompany?.name ?? noDefaultCompany },
    { label: t('detail.department', { company }), value: user.departmentName },
    { label: t('detail.lastLogin'), value: user.lastLoginAt && formatUserTime(user.lastLoginAt) },
    {
      label: t('detail.larkLink'),
      value: user.larkLink ? formatLarkAccount(user.larkLink, tLark) : tLark('card.none'),
    },
  ];

  return (
    <ProfileCard title={t('detail.infoTitle')}>
      <div className={styles.infoBody}>
        <dl className={styles.infoList}>
          {items.map(({ label, value }) => (
            <div key={label} className={styles.infoItem}>
              <dt className={cn(styles.infoLabel, 'mindra-text-xs-regular')}>{label}</dt>
              <dd className={cn(styles.infoValue, 'mindra-text-sm-medium')}>
                {value ?? t('detail.none')}
              </dd>
            </div>
          ))}
        </dl>
        <p className={cn(styles.cannotDelete, 'mindra-text-xs-regular')}>
          {t('detail.cannotDelete')}
        </p>
      </div>
    </ProfileCard>
  );
};
