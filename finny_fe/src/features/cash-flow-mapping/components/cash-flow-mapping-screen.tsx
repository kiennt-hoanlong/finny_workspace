import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { isApiError } from '@/lib';
import { Badge, Button, Callout, Card, cn } from '@mindra-ui';

import { getMappingPage, resolveMappingPage, sortMappings } from '../cash-flow-mapping-view';
import { SELECTED_MAPPING_PARAM } from '../config';
import { useCashFlowMappingListQuery, useMappingPageParams } from '../hooks';
import { useCashFlowMappingActions } from '../use-cash-flow-mapping-actions';
import { useCashFlowMappingErrorText } from '../use-cash-flow-mapping-error-text';
import { CashFlowLookupPanel } from './cash-flow-lookup-panel';
import { CashFlowMappingBreadcrumb } from './cash-flow-mapping-breadcrumb';
import { CashFlowMappingDeleteDialog } from './cash-flow-mapping-delete-dialog';
import { CashFlowMappingFilters } from './cash-flow-mapping-filters';
import { CashFlowMappingFormDialog } from './cash-flow-mapping-form-dialog';
import { CashFlowMappingPagination } from './cash-flow-mapping-pagination';
import { CashFlowMappingTable } from './cash-flow-mapping-table';
import styles from './cash-flow-mapping.module.css';

import type { ICashFlowMapping } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TCashFlowMappingActions } from '../use-cash-flow-mapping-actions';

interface ICashFlowMappingScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

const { Fin02 } = EAuditModule;

/** The dialog a press opened. */
const MappingDialogs = ({ actions }: { actions: TCashFlowMappingActions }) => {
  const { dialog, close, finishSave, finishDelete } = actions;
  if (dialog?.kind === 'form') {
    return (
      <CashFlowMappingFormDialog
        onClose={close}
        onSaved={(saved) => finishSave(saved, dialog.row === null)}
        row={dialog.row}
      />
    );
  }
  if (dialog?.kind === 'delete') {
    return (
      <CashFlowMappingDeleteDialog
        onClose={close}
        onDeleted={() => finishDelete(dialog.row)}
        row={dialog.row}
      />
    );
  }
  return null;
};

/** The title row, the filters, the table with "Thử tra" beside it, and the dialogs. */
const MappingListView = ({ rows }: { rows: ICashFlowMapping[] }) => {
  const { t } = useTranslation('cashFlowMapping');
  const [params, setParams] = useMappingPageParams();
  const [isLookupOpen, setIsLookupOpen] = useState(false);
  const selectedId = params[SELECTED_MAPPING_PARAM];
  const sorted = sortMappings(rows, params.sort, params.order);
  const page = resolveMappingPage(params.page, sorted, selectedId);
  const actions = useCashFlowMappingActions(sorted);
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);

  return (
    <div className={styles.screen}>
      <CashFlowMappingBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        <Badge variant="outline">{t('page.shared')}</Badge>
        <div className={styles.actions}>
          <Button
            aria-expanded={isLookupOpen}
            onClick={() => setIsLookupOpen(!isLookupOpen)}
            variant="outline"
          >
            {t('action.tryOut')}
          </Button>
          {canCreate ? (
            <Button onClick={() => actions.open({ kind: 'form', row: null })}>
              {t('action.add')}
            </Button>
          ) : null}
        </div>
      </header>
      <CashFlowMappingFilters />
      <div className={styles.columns}>
        <Card className={cn(styles.card, styles.list)}>
          <div className={styles.cardHeader}>
            <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
              {t('page.cardTitle')}
            </h2>
          </div>
          {rows.length > 0 ? (
            <div className={styles.tableScroll}>
              <CashFlowMappingTable
                canDelete={canDelete}
                canUpdate={canUpdate}
                onDelete={(row) => actions.open({ kind: 'delete', row })}
                onEdit={(row) => actions.open({ kind: 'form', row })}
                rows={getMappingPage(sorted, page)}
                selectedId={selectedId}
              />
            </div>
          ) : (
            <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('empty.filtered')}</p>
          )}
          <CashFlowMappingPagination
            page={page}
            total={rows.length}
            onPageChange={(next) => {
              void setParams({ page: next });
            }}
          />
        </Card>
        {isLookupOpen ? <CashFlowLookupPanel onClose={() => setIsLookupOpen(false)} /> : null}
      </div>
      <MappingDialogs actions={actions} />
    </div>
  );
};

/**
 * "Danh mục › Nối lưu chuyển tiền" (FIN-02 UC 4.19). A refusal of the backend, such as the
 * administrator role (1a), shows its sentence in the page's place.
 */
export const CashFlowMappingScreen = ({ loading, renderError }: ICashFlowMappingScreenProps) => {
  const query = useCashFlowMappingListQuery();
  const errorText = useCashFlowMappingErrorText();

  if (query.isPending) return loading;
  if (query.isError) {
    if (isApiError(query.error, 403)) {
      return <Callout title={errorText(query.error)} tone="destructive" />;
    }
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    const handleRetry = (): void => {
      void query.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  return <MappingListView rows={query.data} />;
};
