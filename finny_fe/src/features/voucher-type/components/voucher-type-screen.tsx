import { EAuditModule, EPermissionAction, EVoucherTypeStatusFilter } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useWritePermission } from '@/features/access';
import { getCompanyShortName, useWorkingCompaniesQuery } from '@/features/auth';
import { isApiError } from '@/lib';
import { buttonVariants, Callout, Card, cn } from '@mindra-ui';

import { NEW_VOUCHER_TYPE_PATH } from '../config';
import {
  useSelectedVoucherType,
  useVoucherTypeListQuery,
  useVoucherTypePageParams,
} from '../hooks';
import { VOUCHER_TYPE_MODULE_ALL } from '../search-params';
import { useVoucherTypeErrorText } from '../use-voucher-type-error-text';
import { useVoucherTypeListActions } from '../use-voucher-type-list-actions';
import { joinNames } from '../voucher-type-view';
import { VoucherTypeBreadcrumb } from './voucher-type-breadcrumb';
import { VoucherTypeFilters } from './voucher-type-filters';
import {
  SystemVoucherTypeDialog,
  VoucherTypeDeactivateDialog,
  VoucherTypeDeleteDialog,
} from './voucher-type-status-dialogs';
import { VoucherTypeTable } from './voucher-type-table';
import styles from './voucher-type.module.css';

import type { IVoucherType } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TVoucherTypeListActions } from '../use-voucher-type-list-actions';

interface IVoucherTypeScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

const { Fin02 } = EAuditModule;

/** "Dùng chung cho Hoàn Long và Mindra" (Figma 753:28606): the active companies the user sees. */
const useSharedByHint = (): string | null => {
  const { t } = useTranslation('voucherType');
  const companies = useWorkingCompaniesQuery(true).data ?? [];
  const names = companies.filter(({ isActive }) => isActive).map(getCompanyShortName);
  if (names.length === 0) return null;
  return t('page.sharedBy', {
    companies: joinNames(names, t('list.separator'), t('list.and')),
  });
};

/** The dialog a press on the list opened. */
const VoucherTypeListDialogs = ({ actions }: { actions: TVoucherTypeListActions }) => {
  const { dialog, close, handleDone } = actions;
  if (dialog === null) return null;
  const { kind, type } = dialog;
  if (kind === 'deactivate') {
    return <VoucherTypeDeactivateDialog onClose={close} onDone={handleDone} type={type} />;
  }
  if (kind === 'delete') {
    return <VoucherTypeDeleteDialog onClose={close} onDone={handleDone} type={type} />;
  }
  const action = kind === 'systemDeactivate' ? 'deactivate' : 'delete';
  const reason = kind === 'usedDelete' ? 'used' : 'system';
  return <SystemVoucherTypeDialog action={action} onClose={close} reason={reason} type={type} />;
};

/** The title row, the filters, the list and its dialogs, once the list is here. */
const VoucherTypeListView = ({ rows }: { rows: IVoucherType[] }) => {
  const { t } = useTranslation('voucherType');
  const [{ q, module, status }] = useVoucherTypePageParams();
  const { selectedId } = useSelectedVoucherType();
  const actions = useVoucherTypeListActions(rows);
  const sharedBy = useSharedByHint();
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);
  const isFiltered =
    q.trim() !== '' ||
    module !== VOUCHER_TYPE_MODULE_ALL ||
    status !== EVoucherTypeStatusFilter.Active;
  const emptyText = isFiltered ? t('empty.filtered') : t('empty.none');

  return (
    <div className={styles.screen}>
      <VoucherTypeBreadcrumb />
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
      <div className={styles.toolbar}>
        <VoucherTypeFilters />
        <div className={styles.actions}>
          {canCreate ? (
            <Link className={buttonVariants()} to={NEW_VOUCHER_TYPE_PATH}>
              {t('action.add')}
            </Link>
          ) : null}
        </div>
      </div>
      <Card className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle')}
          </h2>
          {sharedBy ? (
            <p className={cn(styles.cardHint, 'mindra-text-sm-regular')}>{sharedBy}</p>
          ) : null}
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <VoucherTypeTable
              canDelete={canDelete}
              isBusy={actions.isBusy}
              onAction={actions.handleAction}
              rows={rows}
              selectedId={selectedId}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{emptyText}</p>
        )}
      </Card>
      <VoucherTypeListDialogs actions={actions} />
    </div>
  );
};

/**
 * "Danh mục › Loại chứng từ" (FIN-02 UC 4.10, the list). A refusal of the backend, such as the
 * administrator role, shows its sentence in the page's place.
 */
export const VoucherTypeScreen = ({ loading, renderError }: IVoucherTypeScreenProps) => {
  const query = useVoucherTypeListQuery();
  const errorText = useVoucherTypeErrorText();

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
  return <VoucherTypeListView rows={query.data} />;
};
