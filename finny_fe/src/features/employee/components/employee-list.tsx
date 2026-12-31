import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { EmptyList } from '@/features/list-filter';
import { useKeptRead } from '@/lib';
import { Card, cn, formatVnNumber, getPageRange, Pagination } from '@mindra-ui';

import { useEmployeeListParams, useEmployeePageQuery } from '../hooks';
import { isEmployeeListFiltered } from '../search-params';
import { EmployeeTable } from './employee-table';
import styles from './employee.module.css';

import type { IEmployeeListProps } from '../types';

const PAGE_SIZES = [ADMIN_LIST_PAGE_SIZE];

/** The list always has 50 rows a page (Bảng 3.8): the size select offers nothing else. */
const keepPageSize = (): void => {};

/**
 * "Hồ sơ nhân viên" of the working company (UC 4.8 step 1), a page at a time, which stays while
 * reading it again fails.
 */
export const EmployeeList = ({ loading, renderError, onCreate }: IEmployeeListProps) => {
  const { t } = useTranslation('employee');
  const [params, setParams] = useEmployeeListParams();
  const query = useEmployeePageQuery();
  const { data, failure, isReading } = useKeptRead(query);

  if (failure) return renderError({ onRetry: failure.onRetry, requestId: failure.requestId });
  if (!data) return loading;

  const { items, meta } = data;
  // An empty list kept from the filter before would be told with the sentence of the new one.
  if (query.isPlaceholderData && meta.total === 0) return loading;
  const { from, to } = getPageRange(meta.page, ADMIN_LIST_PAGE_SIZE, meta.total);

  return (
    <Card aria-busy={isReading} className={styles.listCard}>
      <div className={styles.cardHeader}>
        <h2 className="mindra-text-md-semibold">{t('page.listTitle')}</h2>
        <span className={cn(styles.muted, 'mindra-text-xs-regular')}>
          {t('page.count', { count: meta.total })}
        </span>
      </div>
      {items.length > 0 ? (
        <EmployeeTable rows={items} />
      ) : (
        <EmptyList
          createLabel={t('action.create')}
          isFiltered={isEmployeeListFiltered(params) || meta.total > 0}
          onCreate={onCreate}
        />
      )}
      {meta.totalPages > 1 ? (
        <Pagination
          className={styles.pagination}
          onPageSizeChange={keepPageSize}
          page={meta.page}
          pageCount={meta.totalPages}
          pageSize={ADMIN_LIST_PAGE_SIZE}
          pageSizeOptions={PAGE_SIZES}
          rangeText={`${formatVnNumber(from, 0)} – ${formatVnNumber(to, 0)}`}
          totalText={t('page.count', { count: meta.total })}
          labels={{
            first: t('pagination.first'),
            previous: t('pagination.previous'),
            next: t('pagination.next'),
            last: t('pagination.last'),
            pageSize: t('pagination.pageSize'),
          }}
          onPageChange={(page) => {
            void setParams({ page });
          }}
        />
      ) : null}
    </Card>
  );
};
