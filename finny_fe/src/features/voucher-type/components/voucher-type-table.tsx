import { ECatalogStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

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

import { composeVoucherTypePath } from '../config';
import { useModuleLabel, usePatternDescription } from '../use-voucher-type-labels';
import styles from './voucher-type.module.css';

import type { IVoucherType } from '@finny/shared';

export type TVoucherTypeRowAction = 'deactivate' | 'reactivate' | 'delete';

interface IVoucherTypeTableProps {
  rows: IVoucherType[];
  selectedId: string | null;
  /** "Ngừng dùng", "Dùng lại", "Xóa" show with Delete of FIN-02 at an active company. */
  canDelete: boolean;
  isBusy: boolean;
  onAction: (action: TVoucherTypeRowAction, type: IVoucherType) => void;
}

const COLUMNS = [
  'code',
  'name',
  'prefix',
  'pattern',
  'module',
  'tt99FormNo',
  'resetCycle',
  'retention',
  'attachmentRequired',
  'status',
  'actions',
] as const;

/** QT-93 a: the row selected after a write is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

/**
 * The types by code (4.10 bước 1; Figma 753:28606): the columns of bước 1, the code opening the
 * detail, and "Ngừng dùng" or "Dùng lại", "Xóa" at the end.
 */
export const VoucherTypeTable = ({
  rows,
  selectedId,
  canDelete,
  isBusy,
  onAction,
}: IVoucherTypeTableProps) => {
  const { t } = useTranslation('voucherType');
  const describePattern = usePatternDescription();
  const moduleLabel = useModuleLabel();

  const renderActions = (row: IVoucherType) => {
    const isActive = row.status === ECatalogStatus.Active;
    const statusAction: TVoucherTypeRowAction = isActive ? 'deactivate' : 'reactivate';
    return (
      <span className={styles.rowActions}>
        <Button
          disabled={isBusy}
          onClick={() => onAction(statusAction, row)}
          size="sm"
          variant="ghost"
        >
          {t(`action.${statusAction}`)}
        </Button>
        <Button disabled={isBusy} onClick={() => onAction('delete', row)} size="sm" variant="ghost">
          {t('action.delete')}
        </Button>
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
            <GridCell>
              <Link className={styles.codeLink} to={composeVoucherTypePath(row.id)}>
                {row.code}
              </Link>
            </GridCell>
            <GridCell>{row.name}</GridCell>
            <GridCell>{row.defaultPrefix}</GridCell>
            <GridCell>{describePattern(row.suggestedPattern)}</GridCell>
            <GridCell>{row.moduleCode ? moduleLabel(row.moduleCode) : null}</GridCell>
            <GridCell>{row.tt99FormNo}</GridCell>
            <GridCell>{t(`resetCycle.${row.defaultResetCycle}`)}</GridCell>
            <GridCell>{t(`retention.${row.retention}`)}</GridCell>
            <GridCell>{row.attachmentRequired ? t('yes') : t('no')}</GridCell>
            <GridCell type="status">
              <Badge variant={row.status === ECatalogStatus.Active ? 'success' : 'secondary'}>
                {t(`status.${row.status}`)}
              </Badge>
            </GridCell>
            <GridCell>{canDelete ? renderActions(row) : null}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
