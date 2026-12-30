import { USER_LIST_PAGE_SIZE } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { EmptyList, useRereadLostFilters } from '@/features/list-filter';
import { useKeptRead } from '@/lib';
import { Card, formatVnNumber, getPageRange, Pagination } from '@mindra-ui';

import { useUserListParams, useUsersQuery } from '../hooks';
import { userKeys } from '../queries';
import { isUserListFiltered, toUserListQuery } from '../search-params';
import { UserCardList } from './user-card-list';
import { UserTable } from './user-table';
import styles from './user.module.css';

import type { IUserListProps } from '../types';

const PAGE_SIZES = [USER_LIST_PAGE_SIZE];

/** The list always has 50 rows a page (FIN-01 Bảng 3.8): the size select offers nothing else. */
const keepPageSize = (): void => {};

/** The users of the working company (FIN-01 UC 4.4, main flow), a page at a time: the page read stays while reading it again fails. */
export const UserList = ({ loading, renderError, onCreate }: IUserListProps) => {
  const { t } = useTranslation('user');
  const [params, setParams] = useUserListParams();
  const query = useUsersQuery(toUserListQuery(params));
  const { data, failure, isReading } = useKeptRead(query);
  const rereadLostFilters = useRereadLostFilters(userKeys.filters());
  const companyName = useSessionQuery().data?.activeCompany?.name;

  const handleChangePage = (page: number): void => {
    void setParams({ page });
  };

  if (failure) {
    return renderError({
      ...failure,
      onRetry: () => {
        failure.onRetry();
        rereadLostFilters();
      },
    });
  }
  if (!data) return loading;

  const { items, meta } = data;
  // An empty list kept from the filter before would be told with the sentence of the new one.
  if (query.isPlaceholderData && meta.total === 0) return loading;
  const { from, to } = getPageRange(meta.page, USER_LIST_PAGE_SIZE, meta.total);

  return (
    <Card aria-busy={isReading} className={styles.listCard}>
      {items.length > 0 ? (
        <>
          <UserTable companyName={companyName} users={items} />
          <UserCardList users={items} />
        </>
      ) : (
        <EmptyList
          createLabel={t('list.create')}
          isFiltered={isUserListFiltered(params) || meta.total > 0}
          onCreate={onCreate}
        />
      )}
      <Pagination
        className={styles.pagination}
        onPageChange={handleChangePage}
        onPageSizeChange={keepPageSize}
        page={meta.page}
        pageCount={Math.max(1, meta.totalPages)}
        pageSize={USER_LIST_PAGE_SIZE}
        pageSizeOptions={PAGE_SIZES}
        rangeText={`${formatVnNumber(from, 0)} – ${formatVnNumber(to, 0)}`}
        totalText={t('list.total', { total: formatVnNumber(meta.total, 0) })}
        labels={{
          first: t('list.pagination.first'),
          previous: t('list.pagination.previous'),
          next: t('list.pagination.next'),
          last: t('list.pagination.last'),
          pageSize: t('list.pagination.pageSize'),
        }}
      />
    </Card>
  );
};
