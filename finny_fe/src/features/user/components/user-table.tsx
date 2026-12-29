import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { getUserPath } from '../config';
import { formatUserRoles, formatUserTime, formatValidUntil } from '../format';
import { UserStatusBadge } from './user-status-badge';
import styles from './user.module.css';

import type { IUserListItem } from '@finny/shared';

export interface IUserRowsProps {
  users: IUserListItem[];
  /** Name of the working company, which the department and the roles belong to. */
  companyName?: string;
  className?: string;
}

/**
 * Columns of FIN-01 Bảng 3.8 (Figma 736:264241). The name opens the account. A tablet keeps the
 * name, the roles and the status (Figma 736:264548).
 */
export const UserTable = ({ users, companyName, className }: IUserRowsProps) => {
  const { t } = useTranslation('user');
  const { t: tCommon } = useTranslation('common');
  const department = companyName
    ? t('list.column.departmentAt', { company: companyName })
    : t('list.column.department');
  const roles = companyName
    ? t('list.column.rolesAt', { company: companyName })
    : t('list.column.roles');

  return (
    <DataGrid className={cn(styles.table, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('list.column.name')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('list.column.email')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{department}</GridHeaderCell>
          <GridHeaderCell>{roles}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('list.column.lastLogin')}</GridHeaderCell>
          <GridHeaderCell>{t('list.column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {users.map((user) => (
          <GridRow key={user.id}>
            <GridCell type="link">
              <Link className={styles.nameLink} to={getUserPath(user.id)}>
                {user.name}
              </Link>
            </GridCell>
            <GridCell className={styles.wideOnly}>{user.email}</GridCell>
            <GridCell className={styles.wideOnly}>{user.departmentName}</GridCell>
            <GridCell>{formatUserRoles(user.roles, tCommon)}</GridCell>
            <GridCell className={styles.wideOnly}>
              {formatUserTime(user.lastLoginAt) || t('list.neverLoggedIn')}
              {user.temporaryPasswordUntil ? (
                <p className={cn(styles.cellNote, 'mindra-text-xs-regular')}>
                  {t('list.temporaryPasswordUntil', {
                    validUntil: formatValidUntil(user.temporaryPasswordUntil),
                  })}
                </p>
              ) : null}
            </GridCell>
            <GridCell type="status">
              <UserStatusBadge status={user.status} />
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
