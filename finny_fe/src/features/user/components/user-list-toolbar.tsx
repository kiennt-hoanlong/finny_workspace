import { EUserAccountStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useRoleNames } from '@/lib';
import { cn, Select, SelectOption } from '@mindra-ui';

import { useUserFiltersQuery, useUserListParams } from '../hooks';
import { userListSearchParams } from '../search-params';
import { UserFiltersFailure, UserOptionFilter } from './user-filters';
import { UserSearchInput } from './user-search-input';
import styles from './user.module.css';

/** Value of the option that keeps everyone: a select has no `null`. */
const ALL = '';

/**
 * Search box and filters above the user list (FIN-01 Bảng 3.8). The departments and the roles
 * are those of the working company. Every change goes back to page 1.
 */
export const UserListToolbar = () => {
  const { t } = useTranslation('user');
  const { nameOf } = useRoleNames();
  const [{ departmentId, role, status }, setParams] = useUserListParams();
  const { data: filters } = useUserFiltersQuery();
  const allText = t('list.filter.all');

  return (
    <div className={styles.toolbar}>
      <UserSearchInput className={styles.search} />
      <UserOptionFilter
        aria-label={t('list.filter.department')}
        className={cn(styles.filter, styles.wideFilter)}
        composeText={(value) => t('list.filter.departmentValue', { value })}
        offered={filters?.departments.map(({ id }) => id)}
        value={departmentId ?? ALL}
        onChange={(event) => {
          void setParams({ departmentId: event.target.value || null, page: null });
        }}
      >
        <SelectOption value={ALL}>
          {t('list.filter.departmentValue', { value: allText })}
        </SelectOption>
        {filters?.departments.map(({ id, name }) => (
          <SelectOption key={id} value={id}>
            {t('list.filter.departmentValue', { value: name })}
          </SelectOption>
        ))}
      </UserOptionFilter>
      <UserOptionFilter
        aria-label={t('list.filter.role')}
        className={cn(styles.filter, styles.wideFilter)}
        composeText={(value) => t('list.filter.roleValue', { value })}
        offered={filters?.roles.map((option) => option.role)}
        value={role ?? ALL}
        onChange={(event) => {
          const next = userListSearchParams.role.parse(event.target.value);
          void setParams({ role: next, page: null });
        }}
      >
        <SelectOption value={ALL}>{t('list.filter.roleValue', { value: allText })}</SelectOption>
        {filters?.roles.map((option) => (
          <SelectOption key={option.role} value={option.role}>
            {t('list.filter.roleValue', { value: nameOf(option.role, option.roleName) })}
          </SelectOption>
        ))}
      </UserOptionFilter>
      <Select
        aria-label={t('list.filter.status')}
        className={cn(styles.filter, styles.statusFilter)}
        value={status ?? ALL}
        onChange={(event) => {
          const next = userListSearchParams.status.parse(event.target.value);
          void setParams({ status: next, page: null });
        }}
      >
        <SelectOption value={ALL}>{t('list.filter.statusValue', { value: allText })}</SelectOption>
        {Object.values(EUserAccountStatus).map((value) => (
          <SelectOption key={value} value={value}>
            {t('list.filter.statusValue', { value: t(`status.${value}`) })}
          </SelectOption>
        ))}
      </Select>
      <UserFiltersFailure />
    </div>
  );
};
