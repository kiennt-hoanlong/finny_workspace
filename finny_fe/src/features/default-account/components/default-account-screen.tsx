import { EAuditModule, ECatalogStatus, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { isApiError } from '@/lib';
import { Button, Callout, Card, cn } from '@mindra-ui';

import {
  useDefaultAccountListQuery,
  useDefaultAccountPageParams,
  useSelectedDefaultAccount,
} from '../hooks';
import { DEFAULT_ACCOUNT_FILTER_ALL } from '../search-params';
import { useDefaultAccountErrorText } from '../use-default-account-error-text';
import { useDefaultAccountListActions } from '../use-default-account-list-actions';
import { DefaultAccountBreadcrumb } from './default-account-breadcrumb';
import { DefaultAccountDeactivateDialog } from './default-account-deactivate-dialog';
import { DefaultAccountFilters } from './default-account-filters';
import { DefaultAccountFormDialog } from './default-account-form-dialog';
import { DefaultAccountTable } from './default-account-table';
import styles from './default-account.module.css';

import type { IDefaultAccount } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TDefaultAccountListActions } from '../use-default-account-list-actions';

interface IDefaultAccountScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

const { Fin02 } = EAuditModule;

/** The dialog a press on the list opened. */
const DefaultAccountListDialogs = ({ actions }: { actions: TDefaultAccountListActions }) => {
  const { dialog, close, handleSaved, handleDeactivated } = actions;
  if (dialog === null) return null;
  if (dialog.kind === 'form') {
    return <DefaultAccountFormDialog onClose={close} onSaved={handleSaved} row={dialog.row} />;
  }
  if (dialog.row === null) return null;
  return (
    <DefaultAccountDeactivateDialog onClose={close} onDone={handleDeactivated} row={dialog.row} />
  );
};

/** Whether a filter narrows the list, for the sentence of an empty one. */
const useIsFiltered = (): boolean => {
  const [{ scope, voucherType, lineRole, status }] = useDefaultAccountPageParams();
  return (
    scope !== DEFAULT_ACCOUNT_FILTER_ALL ||
    voucherType !== DEFAULT_ACCOUNT_FILTER_ALL ||
    lineRole !== DEFAULT_ACCOUNT_FILTER_ALL ||
    status !== ECatalogStatus.Active
  );
};

/** The title row, the filters, the list and its dialogs, once the list is here. */
const DefaultAccountListView = ({ rows }: { rows: IDefaultAccount[] }) => {
  const { t } = useTranslation('defaultAccount');
  const { selectedId } = useSelectedDefaultAccount();
  const actions = useDefaultAccountListActions();
  const isFiltered = useIsFiltered();
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);

  return (
    <div className={styles.screen}>
      <DefaultAccountBreadcrumb />
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
      <div className={styles.toolbar}>
        <DefaultAccountFilters />
        <div className={styles.actions}>
          {canCreate ? <Button onClick={actions.handleAdd}>{t('action.add')}</Button> : null}
        </div>
      </div>
      <Card className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle')}
          </h2>
          <p className={cn(styles.cardHint, 'mindra-text-sm-regular')}>{t('page.cardHint')}</p>
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <DefaultAccountTable
              canDelete={canDelete}
              canUpdate={canUpdate}
              isBusy={actions.isBusy}
              onAction={actions.handleAction}
              rows={rows}
              selectedId={selectedId}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
            {isFiltered ? t('empty.filtered') : t('empty.none')}
          </p>
        )}
      </Card>
      <DefaultAccountListDialogs actions={actions} />
    </div>
  );
};

/**
 * "Danh mục › Tài khoản ngầm định" (FIN-02 UC 4.12). A refusal of the backend, such as the
 * administrator role, shows its sentence in the page's place.
 */
export const DefaultAccountScreen = ({ loading, renderError }: IDefaultAccountScreenProps) => {
  const query = useDefaultAccountListQuery();
  const errorText = useDefaultAccountErrorText();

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
  return <DefaultAccountListView rows={query.data} />;
};
