import { ECatalogStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { useDefaultAccountLabels } from '../use-default-account-labels';
import styles from './default-account.module.css';

import type { IDefaultAccount } from '@finny/shared';

import type { TDefaultAccountRowAction } from '../use-default-account-list-actions';

interface IDefaultAccountTableProps {
  rows: IDefaultAccount[];
  selectedId: string | null;
  /** "Sửa" shows with Update of FIN-02 at an active company (QT-63 a). */
  canUpdate: boolean;
  /** "Ngừng dùng" and "Dùng lại" show with Delete of FIN-02 at an active company. */
  canDelete: boolean;
  isBusy: boolean;
  onAction: (action: TDefaultAccountRowAction, row: IDefaultAccount) => void;
}

const COLUMNS = [
  'scope',
  'voucherType',
  'transactionKind',
  'lineRole',
  'side',
  'account',
  'status',
  'actions',
] as const;

/** QT-93 a: the row selected after a write is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

/**
 * The rows in the order the backend gives (4.12 bước 1; Figma 383:1013): the company's own first,
 * then by voucher type and line role. A stopped row can still be edited (bước 6).
 */
export const DefaultAccountTable = ({
  rows,
  selectedId,
  canUpdate,
  canDelete,
  isBusy,
  onAction,
}: IDefaultAccountTableProps) => {
  const { t } = useTranslation('defaultAccount');
  const labels = useDefaultAccountLabels();

  const renderActions = (row: IDefaultAccount) => {
    const statusAction: TDefaultAccountRowAction =
      row.status === ECatalogStatus.Active ? 'deactivate' : 'reactivate';
    return (
      <span className={styles.rowActions}>
        {canUpdate ? (
          <Button disabled={isBusy} onClick={() => onAction('edit', row)} size="sm" variant="ghost">
            {t('action.edit')}
          </Button>
        ) : null}
        {canDelete ? (
          <Button
            disabled={isBusy}
            onClick={() => onAction(statusAction, row)}
            size="sm"
            variant="ghost"
          >
            {t(`action.${statusAction}`)}
          </Button>
        ) : null}
      </span>
    );
  };

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {COLUMNS.map((column) => (
            <GridHeaderCell key={column}>{t(`column.${column}`)}</GridHeaderCell>
          ))}
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow
            key={row.id}
            ref={row.id === selectedId ? scrollIntoView : undefined}
            isSelected={row.id === selectedId}
          >
            <GridCell>{labels.scopeOf(row)}</GridCell>
            <GridCell>{labels.voucherTypeOf(row)}</GridCell>
            <GridCell>{labels.transactionKindOf(row)}</GridCell>
            <GridCell>{labels.lineRoleOf(row.lineRole)}</GridCell>
            <GridCell>{labels.sideOf(row.side)}</GridCell>
            <GridCell title={row.account.name}>{row.account.code}</GridCell>
            <GridCell type="status">
              <Badge variant={row.status === ECatalogStatus.Active ? 'success' : 'secondary'}>
                {t(`status.${row.status}`)}
              </Badge>
            </GridCell>
            <GridCell>{renderActions(row)}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
