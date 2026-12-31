import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ApprovalDialog } from '@/features/employee';
import { useOpenDialog } from '@/lib';
import { Badge, Callout, Card, CardHeader, CardTitle, cn, Skeleton } from '@mindra-ui';

import { filterPendingApprovals, getApprovalCompanies } from '../pending-approval-view';
import { usePendingApprovalParams } from '../search-params';
import { usePendingApprovals } from '../use-pending-approvals';
import { FailedSourceCallout } from './failed-source-callout';
import styles from './pending-approval.module.css';
import { PendingApprovalsFilters } from './pending-approvals-filters';
import { PendingApprovalsTable } from './pending-approvals-table';

/**
 * "Đề nghị chờ tôi duyệt" (FIN-01 Bảng 3.8, Figma 739:84235): the payroll account requests and
 * the partner code changes whose turn it is for the user, at every company, oldest first. A list
 * that misses a kind says so: it neither counts its rows nor says that nothing waits.
 */
export const PendingApprovals = () => {
  const { t } = useTranslation('pendingApproval');
  const { rows, failedSources } = usePendingApprovals();
  const [{ kind, companyId, missingFile }] = usePendingApprovalParams();
  /** The request on screen, by its id. */
  const { dialog: openId, open, close, finish } = useOpenDialog<string>();
  const [notice, setNotice] = useState<string | null>(null);

  if (!rows) return <Skeleton aria-busy="true" className={styles.skeleton} />;

  const isComplete = failedSources.length === 0;
  const companies = getApprovalCompanies(rows);
  // A company of the address with nothing waiting is not one to filter by.
  const filter = {
    kind,
    companyId: companies.find(({ id }) => id === companyId)?.id ?? null,
    isMissingFile: missingFile,
  };
  const shown = filterPendingApprovals(rows, filter);
  const isFiltered = filter.kind !== null || filter.companyId !== null || filter.isMissingFile;

  return (
    <>
      <header className={styles.header}>
        <h1 className="mindra-text-xl-semibold">{t('title')}</h1>
        {isComplete && rows.length > 0 ? (
          <Badge variant="warning">{t('count', { count: rows.length })}</Badge>
        ) : null}
      </header>
      <p className={cn(styles.muted, 'mindra-text-sm-regular')}>{t('description')}</p>
      {notice ? <Callout title={notice} tone="success" /> : null}
      {failedSources.map((source) => (
        <FailedSourceCallout key={source.kind} {...source} />
      ))}
      <PendingApprovalsFilters companies={companies} filter={filter} />
      {isComplete || shown.length > 0 ? (
        <Card className={styles.listCard}>
          <CardHeader className={styles.cardHeader}>
            <CardTitle>{t('listTitle')}</CardTitle>
            <span className={cn(styles.muted, 'mindra-text-xs-regular')}>{t('oldestFirst')}</span>
          </CardHeader>
          {shown.length > 0 ? (
            <PendingApprovalsTable onOpenPayroll={open} rows={shown} />
          ) : (
            <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
              {isFiltered ? t('noMatch') : t('empty')}
            </p>
          )}
        </Card>
      ) : null}
      <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('hint')}</p>
      {openId ? (
        <ApprovalDialog
          onClose={close}
          requestId={openId}
          onDecided={(text) => {
            // Decided once its dialog was left, it is told all the same.
            finish();
            setNotice(text);
          }}
        />
      ) : null}
    </>
  );
};
