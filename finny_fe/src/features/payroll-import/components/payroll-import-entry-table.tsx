import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { EntryStatusBadge } from '@/features/journal-book';
import {
  cn,
  DataGrid,
  formatIsoAsVnDate,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import styles from './payroll-import-entry-table.module.css';

import type { IPayrollImportEntry } from '@finny/shared';
import type { MouseEvent } from 'react';

/** The row would open the entry a second time. */
const keepFromRow = (event: MouseEvent): void => event.stopPropagation();

/**
 * One entry of an import. A draft has no number until the import is posted (QT-82 f). Who may not
 * see what people are paid gets neither the description, which names the employee, nor the amount
 * (QT-59 d).
 */
const PayrollImportEntryRow = ({ entry }: { entry: IPayrollImportEntry }) => {
  const { t } = useTranslation('payrollImport');
  const navigate = useNavigate();
  const path = journalEntryPath(entry.id);
  const description = entry.description ?? t('detail.entries.masked');
  const open = (): void => {
    void navigate(path);
  };

  return (
    <GridRow onClick={open}>
      <GridCell>
        <Link
          aria-label={t('detail.entries.open', { name: entry.entryNumber ?? description })}
          className={cn(styles.open, entry.entryNumber === null && styles.unnumbered)}
          onClick={keepFromRow}
          to={path}
        >
          {entry.entryNumber ?? t('detail.entries.noNumber')}
        </Link>
      </GridCell>
      <GridCell className={styles.fromTablet}>{formatIsoAsVnDate(entry.postingDate)}</GridCell>
      <GridCell>{description}</GridCell>
      <GridCell type="number">
        {entry.totalAmount === null ? null : formatVnNumber(entry.totalAmount, 0)}
      </GridCell>
      <GridCell className={styles.fromTablet} type="status">
        <EntryStatusBadge status={entry.status} />
      </GridCell>
    </GridRow>
  );
};

/**
 * The entries of an import: number, day, description, debit total, status. The whole row opens
 * the entry; the number is the link the keyboard and screen readers go by. A phone leaves the day
 * out, as it is the last day of the salary month on every row, and the status, which the import
 * gives as a whole above unless one entry was amended on its own.
 */
export const PayrollImportEntryTable = ({ entries }: { entries: IPayrollImportEntry[] }) => {
  const { t } = useTranslation('payrollImport');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.number}>
            {t('detail.entries.column.entryNumber')}
          </GridHeaderCell>
          <GridHeaderCell className={cn(styles.date, styles.fromTablet)}>
            {t('detail.entries.column.date')}
          </GridHeaderCell>
          <GridHeaderCell>{t('detail.entries.column.description')}</GridHeaderCell>
          <GridHeaderCell className={styles.total} type="number">
            {t('detail.entries.column.total')}
          </GridHeaderCell>
          <GridHeaderCell className={cn(styles.status, styles.fromTablet)}>
            {t('detail.entries.column.status')}
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {entries.map((entry) => (
          <PayrollImportEntryRow key={entry.id} entry={entry} />
        ))}
      </GridBody>
    </DataGrid>
  );
};
