import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { payrollImportPath } from '@/features/journal';
import { formatVnDateTime } from '@/lib';
import {
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatSalaryMonth } from '../format';
import { usePayrollImportRights } from '../use-payroll-import-rights';
import { PayrollImportRowActions } from './payroll-import-row-actions';
import { PayrollImportStatusBadge } from './payroll-import-status-badge';
import styles from './payroll-import-table.module.css';

import type { IPayrollImport } from '@finny/shared';
import type { MouseEvent } from 'react';

import type { TPayrollImportUndo } from '../use-payroll-import-action-problem';

interface IPayrollImportTableProps {
  imports: IPayrollImport[];
  className?: string;
  onAction: (action: TPayrollImportUndo, payrollImport: IPayrollImport) => void;
}

/** The row would open the import a second time. */
const keepFromRow = (event: MouseEvent): void => event.stopPropagation();

/** A click on the menu of the row, or in it, is not one on the row. */
const isOnRowMenu = (event: MouseEvent): boolean =>
  event.target instanceof Element &&
  event.target.closest('[aria-haspopup="menu"], [role="menu"]') !== null;

/**
 * "Các lần nhập" of design 4.16 bước 1 from a tablet up: the month, the file, who took it in and
 * when, how many entries it holds, the status, and the menu that cancels or deletes it for who may. The
 * whole row opens the import; the month is the link the keyboard and screen readers go by.
 */
export const PayrollImportTable = ({ imports, className, onAction }: IPayrollImportTableProps) => {
  const { t } = useTranslation('payrollImport');
  const navigate = useNavigate();
  const actionsFor = usePayrollImportRights();
  const rowActionsOf = (payrollImport: IPayrollImport): TPayrollImportUndo[] =>
    actionsFor(payrollImport).filter((action) => action !== 'post');
  const hasActions = imports.some((item) => rowActionsOf(item).length > 0);

  return (
    <DataGrid className={cn(styles.grid, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.month}>{t('list.column.month')}</GridHeaderCell>
          <GridHeaderCell>{t('list.column.file')}</GridHeaderCell>
          <GridHeaderCell className={cn(styles.uploader, styles.wideOnly)}>
            {t('list.column.uploader')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.time}>{t('list.column.time')}</GridHeaderCell>
          <GridHeaderCell className={styles.entries} type="number">
            {t('list.column.entries')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.status}>{t('list.column.status')}</GridHeaderCell>
          {hasActions ? (
            <GridHeaderCell aria-label={t('list.column.actions')} className={styles.actions} />
          ) : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {imports.map((item) => {
          const path = payrollImportPath(item.id);
          const month = formatSalaryMonth(item.salaryMonth);
          const open = (event: MouseEvent): void => {
            if (!isOnRowMenu(event)) void navigate(path);
          };
          return (
            <GridRow key={item.id} onClick={open}>
              <GridCell>
                <Link
                  aria-label={t('list.open', { month })}
                  className={styles.open}
                  onClick={keepFromRow}
                  to={path}
                >
                  {month}
                </Link>
              </GridCell>
              <GridCell>{item.fileName}</GridCell>
              <GridCell className={styles.wideOnly}>{item.createdBy.name}</GridCell>
              <GridCell>{formatVnDateTime(new Date(item.createdAt))}</GridCell>
              <GridCell type="number">{formatVnNumber(item.entryCount, 0)}</GridCell>
              <GridCell type="status">
                <PayrollImportStatusBadge payrollImport={item} />
              </GridCell>
              {hasActions ? (
                <PayrollImportRowActions
                  actions={rowActionsOf(item)}
                  onAction={onAction}
                  payrollImport={item}
                />
              ) : null}
            </GridRow>
          );
        })}
      </GridBody>
    </DataGrid>
  );
};
