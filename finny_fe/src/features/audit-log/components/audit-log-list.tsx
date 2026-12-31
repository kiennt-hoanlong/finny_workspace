import { EAuditLogSortDirection } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ReviewPagination } from '@/features/access-review';
import { useKeptRead } from '@/lib';
import { Card, cn } from '@mindra-ui';

import { toAuditLogQuery } from '../filter-rules';
import { useAuditLogParams, useAuditLogsQuery } from '../hooks';
import { toAuditLogFilter } from '../search-params';
import { AuditLogTable } from './audit-log-table';
import styles from './audit-log.module.css';

import type { EAuditLogSort } from '@finny/shared';

import type { IAuditLogListProps } from '../types';
import type { IAuditLogDrafts } from '../use-audit-log-drafts';

interface IAuditLogListOwnProps extends IAuditLogListProps {
  today: string;
  previous: IAuditLogDrafts['previous'];
}

/**
 * The lines the last valid filter keeps (UC-02 steps 1, 2 and 4), a page at a time. While a box
 * holds something the list cannot be asked with, the list stays and says it is the one before.
 */
export const AuditLogList = ({ today, previous, loading, renderError }: IAuditLogListOwnProps) => {
  const { t } = useTranslation('auditLog');
  const [params, setParams] = useAuditLogParams();
  const { data, failure, isReading } = useKeptRead(
    useAuditLogsQuery(toAuditLogQuery(toAuditLogFilter(params), today)),
  );

  if (failure) return renderError(failure);
  if (!data) return loading;

  const { items, meta } = data;
  const handleSort = (column: EAuditLogSort): void => {
    const isGoingUp = params.sort === column && params.direction === EAuditLogSortDirection.Asc;
    void setParams({
      sort: column,
      direction: isGoingUp ? EAuditLogSortDirection.Desc : EAuditLogSortDirection.Asc,
      page: null,
    });
  };
  const previousText = previous?.range
    ? t('list.previousRange', previous.range)
    : t('list.previous');

  return (
    <Card aria-busy={isReading} className={styles.listCard}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardHeading, 'mindra-text-base-semibold')}>{t('list.title')}</h2>
      </div>
      {previous ? (
        <p className={cn(styles.previous, 'mindra-text-sm-regular')} role="status">
          {previousText}
        </p>
      ) : null}
      {items.length > 0 ? (
        <AuditLogTable
          direction={params.direction}
          lines={items}
          onSort={handleSort}
          selectedSeq={params.line}
          sort={params.sort}
          onSelect={(seq) => {
            void setParams({ line: seq });
          }}
        />
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('list.noMatch')}</p>
      )}
      <ReviewPagination
        meta={meta}
        onPageChange={(page) => {
          void setParams({ page, line: null });
        }}
      />
    </Card>
  );
};
