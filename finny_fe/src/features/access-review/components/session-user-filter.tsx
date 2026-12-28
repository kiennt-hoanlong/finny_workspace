import { useTranslation } from 'react-i18next';

import { useReadFailureText } from '@/features/list-filter';
import { cn, Lookup, normalizeSearchText } from '@mindra-ui';

import { SESSION_USER_ALL } from '../config';
import { useSessionsParams, useSessionUserFilter } from '../hooks';
import styles from './access-review.module.css';

import type { ComponentProps } from 'react';

/**
 * By part of the name or of the email, accents and case ignored. "Tất cả" shows only while nothing
 * is typed, so that Enter takes a person who matches.
 */
const matchesUser: ComponentProps<typeof Lookup>['filterOption'] = (
  { value, code, name },
  query,
) => {
  const needle = normalizeSearchText(query);
  if (needle === '') return true;
  return (
    value !== SESSION_USER_ALL &&
    [code, name].some((text) => normalizeSearchText(text).includes(needle))
  );
};

/**
 * "Người dùng" of the sessions tab (UC 4.12, luồng xem phiên 1; Bảng 3.8): one person among those
 * whose sessions the viewer sees, told apart by email. Every change goes back to page 1.
 */
export const SessionUserFilter = () => {
  const { t } = useTranslation(['accessReview', 'common']);
  const getFailureText = useReadFailureText();
  const [, setParams] = useSessionsParams();
  const { usersQuery, selectedUser } = useSessionUserFilter();
  const { data, error, isPending } = usersQuery;
  const allText = t('sessions.filter.all');
  const options = data
    ? [
        { value: SESSION_USER_ALL, code: allText, name: '' },
        ...data.users.map(({ id, name, email }) => ({ value: id, code: name, name: email })),
      ]
    : [];

  return (
    <Lookup
      aria-label={t('sessions.filter.user')}
      className={cn(styles.filter, styles.userFilter)}
      codeLabel={t('sessions.filter.userName')}
      emptyText={error && !data ? getFailureText(error) : t('sessions.filter.userEmpty')}
      filterOption={matchesUser}
      formatSelected={({ code }) => t('sessions.filter.userValue', { value: code })}
      isLoading={isPending}
      loadingText={t('common:loading')}
      nameLabel={t('sessions.filter.userEmail')}
      options={options}
      placeholder={t('sessions.filter.userValue', { value: allText })}
      title={selectedUser ? `${selectedUser.name} · ${selectedUser.email}` : undefined}
      value={selectedUser?.id ?? null}
      onValueChange={(value) => {
        void setParams({ userId: value === SESSION_USER_ALL ? null : value, page: null });
      }}
    />
  );
};
