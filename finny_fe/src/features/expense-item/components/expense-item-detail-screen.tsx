import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { createSearchParams, useNavigate } from 'react-router';

import { APP_PATHS } from '@/constants';
import { isApiError } from '@/lib';
import { Callout, cn, useToast } from '@mindra-ui';

import { EXPENSE_ITEM_PARAMS } from '../config';
import {
  composeExpensePlace,
  DEFAULT_EXPENSE_FILTER,
  isProjectCostItem,
  splitRefusal,
} from '../expense-item-view';
import { useExpenseItemListQuery, useExpenseItemQuery } from '../hooks';
import { useExpenseItemActions } from '../use-expense-item-actions';
import { useExpenseItemErrorText } from '../use-expense-item-error-text';
import { ExpenseItemBreadcrumb } from './expense-item-breadcrumb';
import { ExpenseItemDetailActions } from './expense-item-detail-actions';
import {
  ExpenseItemConditionsPanel,
  ExpenseItemDocumentsPanel,
  ExpenseItemInfoPanel,
} from './expense-item-detail-panels';
import { ExpenseItemDialogs } from './expense-item-dialogs';
import { ExpenseItemStatusBadge } from './expense-item-status-badge';
import styles from './expense-item.module.css';

import type { IExpenseItem } from '@finny/shared';
import type { ReactNode } from 'react';

interface IExpenseItemDetailScreenProps {
  id: string;
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
  notFound: ReactNode;
}

/**
 * The page of one item (Figma 673:155243): its buttons, why the last one was refused, its fields,
 * documents and conditions. An item
 * Finny loads never goes through activation (QT-41 d): it has no conditions panel.
 */
const ExpenseItemDetailView = ({ item }: { item: IExpenseItem }) => {
  const { t } = useTranslation('expenseItem');
  const { showToast } = useToast();
  const navigate = useNavigate();
  const items = useExpenseItemListQuery().data ?? [];
  const parent = items.find(({ id }) => id === item.parentId);
  const [refusal, setRefusal] = useState<string | null>(null);
  const refused = refusal === null ? null : splitRefusal(refusal);
  const actions = useExpenseItemActions({
    // QT-93 a: once done, back to the tree with the row selected.
    onDone: (notice, change) => {
      showToast(notice);
      const { status, selected } = composeExpensePlace(items, DEFAULT_EXPENSE_FILTER, change);
      const params = createSearchParams({
        [EXPENSE_ITEM_PARAMS.status]: status,
        ...(selected === null ? {} : { [EXPENSE_ITEM_PARAMS.selected]: selected }),
      });
      void navigate(`${APP_PATHS.expenseItems}?${params.toString()}`);
    },
    onRefused: setRefusal,
  });

  const canAddDocument = actions.permissions.canUpdate && !isProjectCostItem(item);

  return (
    <div className={styles.screen}>
      <ExpenseItemBreadcrumb itemCode={item.code} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
          {t('format.title', { code: item.code, name: item.name })}
        </h1>
        <ExpenseItemStatusBadge status={item.status} />
        <div className={styles.actions}>
          <ExpenseItemDetailActions
            isPending={actions.isPending}
            item={item}
            onAction={actions.run}
            permissions={actions.permissions}
          />
        </div>
      </header>
      {refused ? (
        <Callout title={refused.title} tone="destructive">
          {refused.description}
        </Callout>
      ) : null}
      <div className={styles.detail}>
        <div className={styles.screen}>
          <ExpenseItemInfoPanel
            item={item}
            parentLabel={parent ? t('format.title', { code: parent.code, name: parent.name }) : ''}
          />
          <ExpenseItemDocumentsPanel
            canAdd={canAddDocument}
            item={item}
            onAdd={() => actions.openAddDocument(item)}
          />
        </div>
        {item.isSystem ? null : <ExpenseItemConditionsPanel item={item} />}
      </div>
      <ExpenseItemDialogs dialog={actions.dialog} onClose={actions.close} onDone={actions.finish} />
    </div>
  );
};

/** "Danh mục › Hạng mục chi phí › {mã}" (FIN-02 UC 4.8, 4.9). */
export const ExpenseItemDetailScreen = ({
  id,
  loading,
  renderError,
  notFound,
}: IExpenseItemDetailScreenProps) => {
  const query = useExpenseItemQuery(id);
  const errorText = useExpenseItemErrorText();

  if (query.isPending) return loading;
  if (query.isError) {
    if (isApiError(query.error, 404)) return notFound;
    if (isApiError(query.error, 403)) {
      return <Callout title={errorText(query.error)} tone="destructive" />;
    }
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    const handleRetry = (): void => {
      void query.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  return <ExpenseItemDetailView item={query.data} />;
};
