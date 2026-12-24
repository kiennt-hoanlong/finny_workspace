import { EAuditModule, EPermissionAction, getReportLineTitle } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { Button, Callout, Card, cn, Skeleton } from '@mindra-ui';

import { useReportLineAccountsQuery } from '../hooks';
import { isOpeningCashLine } from '../report-line-view';
import { useReportLineActions } from '../use-report-line-actions';
import { useReportLineErrorText } from '../use-report-line-error-text';
import { ReportLineAccountsTable } from './report-line-accounts-table';
import { ReportLineDeleteDialog } from './report-line-delete-dialog';
import { ReportLineFormDialog } from './report-line-form-dialog';
import styles from './report-line.module.css';

import type { IReportLine } from '@finny/shared';

const { Fin02 } = EAuditModule;

/**
 * Under the tree, the accounts of the line pressed (4.5 bước 3 đến 6). A total shows its formula and
 * a line of B03 its one preloaded row: neither takes, changes or loses a row (QT-24 d, QT-91 e).
 */
export const ReportLineAccountsPanel = ({ line }: { line: IReportLine }) => {
  const { t } = useTranslation('reportLine');
  const errorText = useReportLineErrorText();
  const query = useReportLineAccountsQuery(line.id);
  const actions = useReportLineActions(line);
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create) && line.isAssignable;
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update) && line.isAssignable;
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete) && line.isAssignable;
  const { dialog } = actions;

  const handleReload = (): void => {
    void query.refetch();
  };
  const getEmptyText = (): string => {
    if (isOpeningCashLine(line)) return t('accounts.openingCash');
    return t(canCreate ? 'accounts.emptyAdd' : 'accounts.empty', { code: line.code });
  };
  const renderRows = () => {
    if (query.isPending) return <Skeleton className={styles.loading} />;
    if (query.isError) {
      return (
        <div className={styles.failure}>
          <Callout title={errorText(query.error)} tone="destructive" />
          <Button onClick={handleReload} variant="outline">
            {t('action.reload')}
          </Button>
        </div>
      );
    }
    if (query.data.length === 0) return <p className={styles.empty}>{getEmptyText()}</p>;
    return (
      <ReportLineAccountsTable
        actions={actions}
        canDelete={canDelete}
        canUpdate={canUpdate}
        rows={query.data}
      />
    );
  };

  return (
    <Card className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
          {t('accounts.title', { code: line.code })}
        </h2>
        <p className={cn(styles.cardHint, 'mindra-text-sm-regular')}>
          {getReportLineTitle(line.name)}
        </p>
      </div>
      {line.formula === null ? null : (
        <p className={styles.formula}>{t('accounts.formula', { formula: line.formula })}</p>
      )}
      {line.isTotal ? null : renderRows()}
      {canCreate ? (
        <div className={styles.cardFooter}>
          <Button onClick={actions.handleAdd}>{t('action.add')}</Button>
        </div>
      ) : null}
      {dialog?.kind === 'form' ? (
        <ReportLineFormDialog
          line={line}
          onClose={actions.close}
          onSaved={(saved) => actions.finish(dialog.row ? 'notice.saved' : 'notice.added', saved)}
          row={dialog.row}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <ReportLineDeleteDialog
          line={line}
          onClose={actions.close}
          onDeleted={() => actions.finish('notice.deleted', dialog.row)}
          row={dialog.row}
        />
      ) : null}
    </Card>
  );
};
