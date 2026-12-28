import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Card, cn, formatVnNumber, getPageRange, Pagination } from '@mindra-ui';

import { useEmployeeListParams, useEmployeePageQuery } from '../hooks';
import { EmployeeTable } from './employee-table';
import styles from './employee.module.css';

import type { IEmployeeListProps } from '../types';

const PAGE_SIZES = [ADMIN_LIST_PAGE_SIZE];

/** The list always has 50 rows a page (Bảng 3.8): the size select offers nothing else. */
const keepPageSize = (): void => {};

/** "Hồ sơ nhân viên" of the working company (UC 4.8 step 1), a page at a time. */
export const EmployeeList = ({ loading, renderError }: IEmployeeListProps) => {
  const { t } = useTranslation(['employee', 'common']);
  const [, setParams] = useEmployeeListParams();
  const query = useEmployeePageQuery();

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({
      onRetry: () => {
        void query.refetch();
      },
      requestId,
    });
  }

  const { items, meta } = query.data;
  const { from, to } = getPageRange(meta.page, ADMIN_LIST_PAGE_SIZE, meta.total);

  return (
    <Card aria-busy={query.isFetching} className={styles.listCard}>
      <div className={styles.cardHeader}>
        <h2 className="mindra-text-md-semibold">{t('page.listTitle')}</h2>
        <span className={cn(styles.muted, 'mindra-text-xs-regular')}>
          {t('page.count', { count: meta.total })}
        </span>
      </div>
      {items.length > 0 ? (
        <EmployeeTable rows={items} />
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('common:list.noMatch')}</p>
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
