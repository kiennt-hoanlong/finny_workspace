import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn } from '@mindra-ui';

import { getUserPath } from '../config';
import { formatUserRoles } from '../format';
import { UserStatusBadge } from './user-status-badge';
import styles from './user.module.css';

import type { IUserRowsProps } from './user-table';

/** The list on a phone (Figma 736:264762): one item per user, name over email and roles. */
export const UserCardList = ({ users, className }: IUserRowsProps) => {
  const { t } = useTranslation('common');
  return (
    <ul className={cn(styles.cards, className)}>
      {users.map((user) => (
        <li key={user.id} className={styles.cardItem}>
          <div className={styles.cardText}>
            <Link
              className={cn(styles.cardTitle, 'mindra-text-sm-medium')}
              to={getUserPath(user.id)}
            >
              {user.name}
            </Link>
            <p className={cn(styles.cardSummary, 'mindra-text-xs-regular')}>
              {[user.email, formatUserRoles(user.roles, t)].filter(Boolean).join(' · ')}
            </p>
          </div>
          <UserStatusBadge status={user.status} />
        </li>
      ))}
    </ul>
  );
};
