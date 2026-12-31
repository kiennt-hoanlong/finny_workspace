import { getVnTodayIso } from '@/lib';

import { useAuditLogParams } from '../hooks';
import { useAuditLogDrafts } from '../use-audit-log-drafts';
import { AuditLogDetail } from './audit-log-detail';
import { AuditLogFilters } from './audit-log-filters';
import { AuditLogList } from './audit-log-list';
import styles from './audit-log.module.css';

import type { IAuditLogListProps } from '../types';

interface IAuditLogScreenProps extends IAuditLogListProps {
  /** Today in Vietnam time, `YYYY-MM-DD`: the last of the seven days of step 1. */
  today?: string;
}

/**
 * "Nhật ký truy cập" (FIN-21 UC-02; Figma 1667:211141): the filters, the list, and under it the
 * details of the line that was chosen. Read only, for whoever holds the View cell of FIN-21.
 */
export const AuditLogScreen = ({
  today = getVnTodayIso(),
  loading,
  renderError,
}: IAuditLogScreenProps) => {
  const [{ line }] = useAuditLogParams();
  const drafts = useAuditLogDrafts(today);

  return (
    <div className={styles.screen}>
      <AuditLogFilters drafts={drafts} />
      <AuditLogList
        loading={loading}
        previous={drafts.previous}
        renderError={renderError}
        today={today}
      />
      {line === null ? null : (
        <AuditLogDetail loading={loading} renderError={renderError} seq={line} />
      )}
    </div>
  );
};
