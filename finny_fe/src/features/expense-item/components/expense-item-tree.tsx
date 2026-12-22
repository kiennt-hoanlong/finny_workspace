import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import {
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridTreeCell,
} from '@mindra-ui';

import { getExpenseTreeLines } from '../expense-item-view';
import { ExpenseItemRowActions } from './expense-item-row-actions';
import { ExpenseItemStatusBadge } from './expense-item-status-badge';
import styles from './expense-item.module.css';

import type { IExpenseItem } from '@finny/shared';

import type {
  IExpenseItemPermissions,
  IExpenseTreeRow,
  TExpenseItemAction,
} from '../expense-item-view';

interface IExpenseItemTreeProps {
  rows: IExpenseTreeRow[];
  /** The groups closed by their arrow. */
  closedIds: ReadonlySet<string>;
  onToggle: (groupId: string) => void;
  selectedId: string | null;
  permissions: IExpenseItemPermissions;
  isPending: boolean;
  onAction: (action: TExpenseItemAction, item: IExpenseItem) => void;
}

/**
 * The tree of 4.8 bước 1: code, name, nature, suggested account, deductible, number of
 * documents, status, actions. A group opens and closes by its arrow; the code opens the item.
 */
export const ExpenseItemTree = ({
  rows,
  closedIds,
  onToggle,
  selectedId,
  permissions,
  isPending,
  onAction,
}: IExpenseItemTreeProps) => {
  const { t } = useTranslation('expenseItem');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('column.code')}</GridHeaderCell>
          <GridHeaderCell>{t('column.name')}</GridHeaderCell>
          <GridHeaderCell>{t('column.nature')}</GridHeaderCell>
          <GridHeaderCell>{t('column.account')}</GridHeaderCell>
          <GridHeaderCell className={styles.deductibleHeader}>
            {t('column.deductible')}
          </GridHeaderCell>
          <GridHeaderCell type="number">{t('column.documents')}</GridHeaderCell>
          <GridHeaderCell>{t('column.status')}</GridHeaderCell>
          <GridHeaderCell>
            <span className={styles.srOnly}>{t('column.actions')}</span>
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {getExpenseTreeLines(rows, closedIds).map(({ item, kind }) => (
          <GridRow key={item.id} isSelected={item.id === selectedId}>
            <GridCell>
              <Link className={styles.codeLink} to={`${APP_PATHS.expenseItems}/${item.id}`}>
                {item.code}
              </Link>
            </GridCell>
            <GridTreeCell
              kind={kind}
              level={0}
              onToggle={() => onToggle(item.id)}
              toggleLabel={item.name}
            >
              <span className={item.level === 1 ? styles.groupName : undefined}>{item.name}</span>
            </GridTreeCell>
            <GridCell>{t(`nature.${item.nature}`)}</GridCell>
            <GridCell>{item.suggestedAccount?.code}</GridCell>
            <GridCell>{item.isDeductible ? t('yes') : t('no')}</GridCell>
            <GridCell type="number">{item.documents.length}</GridCell>
            <GridCell type="status">
              <ExpenseItemStatusBadge status={item.status} />
            </GridCell>
            <ExpenseItemRowActions
              isPending={isPending}
              item={item}
              onAction={onAction}
              permissions={permissions}
            />
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
