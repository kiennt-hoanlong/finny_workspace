import { useState } from 'react';

import { EAuditModule, EPermissionAction, filterMisaAccounts } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { ReadFailure } from '@/features/approval';
import { isApiError, isConnectionLost } from '@/lib';
import { Button, Callout, Card, cn, useToast } from '@mindra-ui';

import { useMisaAccountListQuery, useMisaAccountPageParams } from '../hooks';
import {
  countMissing,
  findRowAfterEdit,
  getMisaAccountPage,
  resolveMisaAccountPage,
  sortMisaAccounts,
} from '../misa-account-view';
import { useMisaAccountErrorText } from '../use-misa-account-error-text';
import { useMisaAccountExport } from '../use-misa-account-export';
import { MisaAccountBreadcrumb } from './misa-account-breadcrumb';
import { MisaAccountEditDialog } from './misa-account-edit-dialog';
import { MisaAccountFilters } from './misa-account-filters';
import { MisaAccountPagination } from './misa-account-pagination';
import { MisaAccountTable } from './misa-account-table';
import styles from './misa-account.module.css';

import type { IMisaAccount } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TMisaAccountSaved } from '../hooks';

interface IMisaAccountScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

const { Fin02 } = EAuditModule;

/** The count, the filters, the list and its dialog, once the lookup is here (Figma 750:24989). */
const MisaAccountListView = ({ lookup }: { lookup: IMisaAccount[] }) => {
  const { t } = useTranslation('misaAccount');
  const { showToast } = useToast();
  const params = useMisaAccountPageParams();
  const { filter, selectedId, sort, direction } = params;
  const [editedRow, setEditedRow] = useState<IMisaAccount | null>(null);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canExport = useWritePermission(Fin02, EPermissionAction.Export);
  const sortRows = (rows: readonly IMisaAccount[]) => sortMisaAccounts(rows, sort, direction);
  const exporter = useMisaAccountExport(sortRows);
  const rows = sortRows(filterMisaAccounts(lookup, filter));
  const page = resolveMisaAccountPage(params.askedPage, rows, selectedId);
  const missing = countMissing(lookup);

  const handleSaved: TMisaAccountSaved = (saved, freshLookup) => {
    setEditedRow(null);
    showToast(t('notice.saved', { code: saved.code, finny: saved.finnyAccount?.code }));
    params.select(findRowAfterEdit(rows, filterMisaAccounts(freshLookup, filter), saved.id));
  };

  return (
    <div className={styles.screen}>
      <MisaAccountBreadcrumb />
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
      <Callout
        title={missing > 0 ? t('page.missing', { count: missing }) : t('page.noneMissing')}
        tone={missing > 0 ? 'warning' : 'success'}
      />
      <MisaAccountFilters filter={filter} onChange={params.setFilter}>
        {canExport ? (
          <Button
            disabled={exporter.isExporting}
            onClick={() => exporter.start(filter)}
            variant="outline"
          >
            {t('action.export')}
          </Button>
        ) : null}
      </MisaAccountFilters>
      <Card className={styles.tableCard}>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <MisaAccountTable
              direction={direction}
              onEdit={canUpdate ? setEditedRow : undefined}
              onSort={params.sortBy}
              rows={getMisaAccountPage(rows, page)}
              selectedId={selectedId}
              sort={sort}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('empty')}</p>
        )}
        <MisaAccountPagination onPageChange={params.setPage} page={page} total={rows.length} />
      </Card>
      {editedRow ? (
        <MisaAccountEditDialog
          onClose={() => setEditedRow(null)}
          onSaved={handleSaved}
          row={editedRow}
        />
      ) : null}
    </div>
  );
};

/** "Danh mục › Bảng tra tài khoản MISA cũ" (FIN-02 UC 4.6). */
export const MisaAccountScreen = ({ loading, renderError }: IMisaAccountScreenProps) => {
  const query = useMisaAccountListQuery();
  const errorText = useMisaAccountErrorText();
  const handleRetry = (): void => {
    void query.refetch();
  };

  // A list read before stays on screen when reading it again fails.
  if (query.data) return <MisaAccountListView lookup={query.data} />;
  if (query.isPending) return loading;
  if (isApiError(query.error, 403)) {
    return <Callout title={errorText(query.error)} tone="destructive" />;
  }
  if (isConnectionLost(query.error)) {
    return <ReadFailure describeError={errorText} error={query.error} onRetry={handleRetry} />;
  }
  const requestId = isApiError(query.error) ? query.error.requestId : undefined;
  return renderError({ onRetry: handleRetry, requestId });
};
