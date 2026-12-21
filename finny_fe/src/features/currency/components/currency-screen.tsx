import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { isApiError } from '@/lib';
import { Button, Callout, Card, cn, useToast } from '@mindra-ui';

import { getKeyAfterDelete } from '../currency-view';
import { useCurrencyListQuery, useReactivateCurrencyMutation, useSelectedCurrency } from '../hooks';
import { useCurrencyErrorText } from '../use-currency-error-text';
import { CurrencyBreadcrumb } from './currency-breadcrumb';
import { CurrencyFormDialog } from './currency-form-dialog';
import { CurrencyDeactivateDialog, CurrencyDeleteDialog } from './currency-status-dialogs';
import { CurrencyTable } from './currency-table';
import styles from './currency.module.css';

import type { ICurrency } from '@finny/shared';
import type { ReactNode } from 'react';

interface ICurrencyScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

type TOpenDialog =
  { kind: 'add' } | { kind: 'edit' | 'deactivate' | 'delete'; currency: ICurrency } | null;

const { Fin02 } = EAuditModule;

/** The title row, the list and its dialogs, once the list is here. */
const CurrencyListView = ({ rows }: { rows: ICurrency[] }) => {
  const { t } = useTranslation('currency');
  const { showToast } = useToast();
  const errorText = useCurrencyErrorText();
  const { selectedCode, select } = useSelectedCurrency();
  const [dialog, setDialog] = useState<TOpenDialog>(null);
  const canCreate = useWritePermission(Fin02, EPermissionAction.Create);
  const canUpdate = useWritePermission(Fin02, EPermissionAction.Update);
  const canDelete = useWritePermission(Fin02, EPermissionAction.Delete);

  // QT-93 a, c: the dialog closes, the sentence shows in the corner, the row is selected.
  const done = (key: string, code: string, selected: string | null = code): void => {
    setDialog(null);
    showToast(t(key, { code }));
    select(selected);
  };
  const reactivate = useReactivateCurrencyMutation((saved) =>
    done('notice.reactivated', saved.code),
  );
  // "Dùng lại" asks nothing (bước 5): a refusal shows in the corner, in red.
  const handleReactivate = (currency: ICurrency): void =>
    reactivate.mutate(currency.code, {
      onError: (error) => showToast(errorText(error), 'destructive'),
    });
  const codes = rows.map(({ code }) => code);

  return (
    <div className={styles.screen}>
      <CurrencyBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        <div className={styles.actions}>
          {canCreate ? (
            <Button onClick={() => setDialog({ kind: 'add' })}>{t('action.add')}</Button>
          ) : null}
        </div>
      </header>
      <Card className={styles.tableCard}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle')}
          </h2>
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <CurrencyTable
              canDelete={canDelete}
              canUpdate={canUpdate}
              isReactivating={reactivate.isPending}
              onDeactivate={(currency) => setDialog({ kind: 'deactivate', currency })}
              onDelete={(currency) => setDialog({ kind: 'delete', currency })}
              onEdit={(currency) => setDialog({ kind: 'edit', currency })}
              onReactivate={handleReactivate}
              rows={rows}
              selectedCode={selectedCode}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('empty')}</p>
        )}
      </Card>
      {dialog?.kind === 'add' ? (
        <CurrencyFormDialog
          currency={null}
          onClose={() => setDialog(null)}
          onSaved={(saved) => done('notice.added', saved.code)}
        />
      ) : null}
      {dialog?.kind === 'edit' ? (
        <CurrencyFormDialog
          currency={dialog.currency}
          onClose={() => setDialog(null)}
          onSaved={(saved) => done('notice.saved', saved.code)}
        />
      ) : null}
      {dialog?.kind === 'deactivate' ? (
        <CurrencyDeactivateDialog
          currency={dialog.currency}
          onClose={() => setDialog(null)}
          onDone={() => done('notice.deactivated', dialog.currency.code)}
        />
      ) : null}
      {dialog?.kind === 'delete' ? (
        <CurrencyDeleteDialog
          currency={dialog.currency}
          onClose={() => setDialog(null)}
          onDone={() =>
            done(
              'notice.deleted',
              dialog.currency.code,
              getKeyAfterDelete(codes, dialog.currency.code),
            )
          }
        />
      ) : null}
    </div>
  );
};

/**
 * "Danh mục › Loại tiền" (FIN-02 UC 4.13, the currency part). A refusal of the backend, such as
 * the administrator role, shows its sentence in the page's place.
 */
export const CurrencyScreen = ({ loading, renderError }: ICurrencyScreenProps) => {
  const query = useCurrencyListQuery();
  const errorText = useCurrencyErrorText();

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
  return <CurrencyListView rows={query.data} />;
};
