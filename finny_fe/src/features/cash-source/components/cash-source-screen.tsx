import { EApprovalRequestKind, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePermission, useWritePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { isApiError, useKeptRead } from '@/lib';
import { Badge, Button, Callout, Card, cn } from '@mindra-ui';

import { getCashSourcePage, resolveCashSourcePage, sortCashSources } from '../cash-source-view';
import {
  useCashSourceListQuery,
  useCashSourcePageParams,
  useCashSourceQuery,
  useSelectedCashSource,
} from '../hooks';
import { useCashSourceActions } from '../use-cash-source-actions';
import { useCashSourceErrorText } from '../use-cash-source-error-text';
import { useLinkedCashSource } from '../use-linked-cash-source';
import { CashSourceBreadcrumb } from './cash-source-breadcrumb';
import { CashSourceDialogs } from './cash-source-dialogs';
import { CashSourceFilters } from './cash-source-filters';
import { CashSourcePagination } from './cash-source-pagination';
import { CashSourceTable } from './cash-source-table';
import styles from './cash-source.module.css';

import type { ICashSource } from '@finny/shared';
import type { ReactNode } from 'react';

interface ICashSourceScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

const { Fin02, Fin13 } = EAuditModule;

/** The title row, the filters, the list and its dialogs, once the list is here. */
const CashSourceListView = ({ rows }: { rows: ICashSource[] }) => {
  const { t } = useTranslation('cashSource');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const query = useCashSourceQuery();
  const [{ sort, direction, page: askedPage }, setParams] = useCashSourcePageParams();
  const { selectedId } = useSelectedCashSource();
  const sorted = sortCashSources(rows, sort, direction);
  const page = resolveCashSourcePage(askedPage, sorted, selectedId);
  const shown = getCashSourcePage(sorted, page);
  const actions = useCashSourceActions(rows);
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);
  const canViewLedger = usePermission(Fin13, EPermissionAction.View);
  const isFiltered = Object.keys(query).length > 0;
  // Figma 743:122734: a change of custodian waiting is told under the list, with who keeps it.
  const waitingCustodian = rows.filter(({ pendingKinds }) =>
    pendingKinds.includes(EApprovalRequestKind.CashSourceCustodianChange),
  );
  const emptyText = isFiltered ? t('empty.filtered') : t('empty.none', { company });

  return (
    <div className={styles.screen}>
      <CashSourceBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        {company ? <Badge variant="secondary">{company}</Badge> : null}
        <div className={styles.actions}>
          {canCreate ? (
            <Button onClick={() => actions.open({ kind: 'add' })}>{t('action.add')}</Button>
          ) : null}
        </div>
      </header>
      <CashSourceFilters />
      <Card className={styles.tableCard}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle', { company })}
          </h2>
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <CashSourceTable
              canDelete={canDelete}
              canUpdate={canUpdate}
              canViewLedger={canViewLedger}
              isBusy={actions.isBusy}
              onAction={actions.handleAction}
              rows={shown}
              selectedId={selectedId}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{emptyText}</p>
        )}
        <CashSourcePagination
          page={page}
          total={rows.length}
          onPageChange={(next) => {
            void setParams({ page: next });
          }}
        />
        {waitingCustodian.length > 0 ? (
          <div className={styles.cardBody}>
            {waitingCustodian.map((source) => (
              <Callout
                key={source.id}
                title={t('waitingCustodian.title', { code: source.code })}
                tone="warning"
              >
                {t('waitingCustodian.description', { name: source.custodian.fullName })}
              </Callout>
            ))}
          </div>
        ) : null}
      </Card>
      <CashSourceDialogs
        dialog={actions.dialog}
        onClose={actions.close}
        onDone={actions.finish}
        rows={rows}
      />
    </div>
  );
};

/**
 * "Danh mục › Nguồn tiền" (FIN-02 UC 4.16). A refusal of the backend, such as the administrator
 * role, shows its sentence in the page's place.
 */
export const CashSourceScreen = ({ loading, renderError }: ICashSourceScreenProps) => {
  const query = useCashSourceListQuery(useCashSourceQuery());
  const linked = useLinkedCashSource(query);
  const { data, failure } = useKeptRead(query);
  const errorText = useCashSourceErrorText();

  const renderFailure = (error: Error, onRetry: () => void): ReactNode =>
    isApiError(error, 403) ? (
      <Callout title={errorText(error)} tone="destructive" />
    ) : (
      renderError({ onRetry, requestId: isApiError(error) ? error.requestId : undefined })
    );

  if (failure) return renderFailure(failure.error, failure.onRetry);
  if (!data || linked.isPending) return loading;
  if (linked.error) {
    return renderFailure(linked.error, () => {
      void linked.refetch();
    });
  }
  return <CashSourceListView rows={data} />;
};
