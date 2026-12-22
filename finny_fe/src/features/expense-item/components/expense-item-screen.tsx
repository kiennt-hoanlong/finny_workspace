import { useState } from 'react';

import { EExpenseItemStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';
import { Badge, Button, Callout, Card, cn, useToast } from '@mindra-ui';

import { composeExpensePlace, composeExpenseTree, splitRefusal } from '../expense-item-view';
import { useExpenseItemListQuery, useExpenseItemPageParams } from '../hooks';
import { useExpenseItemActions } from '../use-expense-item-actions';
import { useExpenseItemErrorText } from '../use-expense-item-error-text';
import { useExpenseItemExport } from '../use-expense-item-export';
import { ExpenseItemBreadcrumb } from './expense-item-breadcrumb';
import { ExpenseItemDialogs } from './expense-item-dialogs';
import { ExpenseItemFilters } from './expense-item-filters';
import { ExpenseItemTree } from './expense-item-tree';
import styles from './expense-item.module.css';

import type { IExpenseItem } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TExpenseItemAction } from '../expense-item-view';

interface IExpenseItemScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/** The title, the bar of filters and buttons, the tree and its dialogs (Figma 1476:318473). */
const ExpenseItemListView = ({ items }: { items: IExpenseItem[] }) => {
  const { t } = useTranslation('expenseItem');
  const { showToast } = useToast();
  const { filter, setFilter, selectedId, select, goTo } = useExpenseItemPageParams();
  const company = useSessionQuery().data?.activeCompany;
  const [closedIds, setClosedIds] = useState<ReadonlySet<string>>(new Set());
  const showRefusal = (text: string | null): void => {
    if (text === null) return;
    const { title, description } = splitRefusal(text);
    showToast(title, 'destructive', description);
  };
  const actions = useExpenseItemActions({
    onDone: (notice, change) => {
      showToast(notice);
      // The row just changed is selected (QT-93 a): no closed group may hide it.
      setClosedIds(new Set());
      goTo(composeExpensePlace(items, filter, change));
    },
    onRefused: showRefusal,
  });
  const exporter = useExpenseItemExport();
  const rows = composeExpenseTree(items, filter);
  const emptyKey =
    filter.status === EExpenseItemStatus.NotActivated ? 'empty.noneWaiting' : 'empty.noMatch';

  const handleAction = (action: TExpenseItemAction, item: IExpenseItem): void => {
    // The row stays marked behind the question and after a refusal (Figma 1476:318090, 752:28910).
    select(item.id);
    actions.run(action, item);
  };
  const toggleGroup = (id: string): void =>
    setClosedIds((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className={styles.screen}>
      <ExpenseItemBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        {company ? <Badge variant="outline">{company.name}</Badge> : null}
      </header>
      <ExpenseItemFilters filter={filter} onChange={setFilter}>
        {actions.permissions.canExport ? (
          <Button
            disabled={exporter.isExporting}
            variant="outline"
            onClick={() => {
              void exporter.start(rows);
            }}
          >
            {t('action.export')}
          </Button>
        ) : null}
        {actions.permissions.canCreate ? (
          <Button onClick={actions.openAdd}>{t('action.add')}</Button>
        ) : null}
      </ExpenseItemFilters>
      <Card className={styles.tableCard}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle')}
          </h2>
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <ExpenseItemTree
              closedIds={closedIds}
              isPending={actions.isPending}
              onAction={handleAction}
              onToggle={toggleGroup}
              permissions={actions.permissions}
              rows={rows}
              selectedId={selectedId}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t(emptyKey)}</p>
        )}
      </Card>
      <ExpenseItemDialogs dialog={actions.dialog} onClose={actions.close} onDone={actions.finish} />
    </div>
  );
};

/** "Danh mục › Hạng mục chi phí" (FIN-02 UC 4.8, 4.9). */
export const ExpenseItemScreen = ({ loading, renderError }: IExpenseItemScreenProps) => {
  const query = useExpenseItemListQuery();
  const errorText = useExpenseItemErrorText();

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
  return <ExpenseItemListView items={query.data} />;
};
