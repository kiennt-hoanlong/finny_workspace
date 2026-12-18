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
import { PayrollImportStatusBadge } from './payroll-import-status-badge';
import styles from './payroll-import-table.module.css';

import type { IPayrollImport } from '@finny/shared';
import type { MouseEvent } from 'react';

interface IPayrollImportTableProps {
  imports: IPayrollImport[];
  className?: string;
}

/** The row would open the import a second time. */
const keepFromRow = (event: MouseEvent): void => event.stopPropagation();

/**
 * "Các lần nhập" of design 4.16 bước 1 from a tablet up: the month, the file, who took it in and
 * when, how many employees, the status. The whole row opens the import; the month is the link
 * the keyboard and screen readers go by.
 */
export const PayrollImportTable = ({ imports, className }: IPayrollImportTableProps) => {
  const { t } = useTranslation('payrollImport');
  const navigate = useNavigate();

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
          <GridHeaderCell className={styles.employees} type="number">
            {t('list.column.employees')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.status}>{t('list.column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {imports.map((item) => {
          const path = payrollImportPath(item.id);
          const month = formatSalaryMonth(item.salaryMonth);
          const open = (): void => {
            void navigate(path);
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
              <GridCell type="number">{formatVnNumber(item.employeeCount, 0)}</GridCell>
              <GridCell type="status">
                <PayrollImportStatusBadge status={item.status} />
              </GridCell>
            </GridRow>
          );
        })}
      </GridBody>
    </DataGrid>
  );
};
