import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { EntryStatusBadge } from '@/features/journal-book';
import {
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import styles from './payroll-import-entry-table.module.css';

import type { IPayrollImportEntry, IPayrollImportEntryAmounts } from '@finny/shared';
import type { MouseEvent } from 'react';

/** The amounts of design 4.16 bước 3, in its order, and the narrowest screen each is shown on. */
const AMOUNT_COLUMNS: readonly { key: keyof IPayrollImportEntryAmounts; from?: string }[] = [
  { key: 'salary', from: styles.fromTablet },
  { key: 'allowance', from: styles.fromDesktop },
  { key: 'employeeInsurance', from: styles.fromDesktop },
  { key: 'personalIncomeTax', from: styles.fromDesktop },
  { key: 'netPay' },
];

/** The row would open the entry a second time. */
const keepFromRow = (event: MouseEvent): void => event.stopPropagation();

/**
 * One entry of an import. A draft has no number until it is posted (QT-82 f). Who may not see what
 * each person is paid gets neither the employee nor an amount (1a); of an entry made before v0.4.0
 * the salary and the allowance were not kept apart, which a dash says.
 */
const PayrollImportEntryRow = ({ entry }: { entry: IPayrollImportEntry }) => {
  const { t } = useTranslation(['payrollImport', 'common']);
  const navigate = useNavigate();
  const { employee, amounts, entryNumber, payrollMasked, status } = entry;
  const isNumbered = entryNumber !== null;
  const path = journalEntryPath(entry.id);
  const name = employee
    ? t('payrollImport:detail.entries.employee', { code: employee.code, name: employee.name })
    : t('payrollImport:detail.entries.masked');
  const open = (): void => {
    void navigate(path);
  };
  const formatAmount = (key: keyof IPayrollImportEntryAmounts): string => {
    if (payrollMasked) return '';
    const amount = amounts?.[key] ?? null;
    return amount === null ? t('common:unnamed') : formatVnNumber(amount, 0);
  };

  return (
    <GridRow onClick={open}>
      <GridCell>
        <Link
          className={cn(styles.open, !isNumbered && styles.unnumbered)}
          onClick={keepFromRow}
          to={path}
          aria-label={
            isNumbered
              ? t('payrollImport:detail.entries.open', { name: entryNumber })
              : t('payrollImport:detail.entries.openUnnumbered', { name })
          }
        >
          {entryNumber ?? t('payrollImport:detail.entries.noNumber')}
        </Link>
      </GridCell>
      <GridCell>{name}</GridCell>
      {AMOUNT_COLUMNS.map(({ key, from }) => (
        <GridCell key={key} className={from} type="number">
          {formatAmount(key)}
        </GridCell>
      ))}
      <GridCell className={styles.fromTablet} type="status">
        <EntryStatusBadge status={status} />
      </GridCell>
    </GridRow>
  );
};

interface IPayrollImportEntryTableProps {
  /** One page of them. */
  entries: IPayrollImportEntry[];
  /** "3 bút toán", of the whole import. */
  totalLabel: string;
  /** Of the whole import; `null` for who may not see what each person is paid. */
  totals: IPayrollImportEntryAmounts | null;
}

/**
 * The entries of an import (design 4.16 bước 3): number, employee, the amounts of their row of the
 * file, status, then what they add up to, to hold against the file. The whole row opens the entry;
 * the number is the link the keyboard and screen readers go by. A phone keeps the net pay of the
 * amounts, a tablet the salary too.
 */
export const PayrollImportEntryTable = ({
  entries,
  totalLabel,
  totals,
}: IPayrollImportEntryTableProps) => {
  const { t } = useTranslation(['payrollImport', 'common']);
  const formatTotal = (amount: number | null): string =>
    amount === null ? t('common:unnamed') : formatVnNumber(amount, 0);

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.number}>
            {t('payrollImport:detail.entries.column.entryNumber')}
          </GridHeaderCell>
          <GridHeaderCell>{t('payrollImport:detail.entries.column.employee')}</GridHeaderCell>
          {AMOUNT_COLUMNS.map(({ key, from }) => (
            <GridHeaderCell
              key={key}
              className={cn(styles.amount, styles[key], from)}
              type="number"
            >
              {t(`payrollImport:detail.entries.column.${key}`)}
            </GridHeaderCell>
          ))}
          <GridHeaderCell className={cn(styles.status, styles.fromTablet)}>
            {t('payrollImport:detail.entries.column.status')}
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {entries.map((entry) => (
          <PayrollImportEntryRow key={entry.id} entry={entry} />
        ))}
      </GridBody>
      {totals ? (
        <GridFoot>
          <GridRow className={styles.total}>
            <GridCell>{t('payrollImport:detail.entries.total')}</GridCell>
            <GridCell>{totalLabel}</GridCell>
            {AMOUNT_COLUMNS.map(({ key, from }) => (
              <GridCell key={key} className={from} type="number">
                {formatTotal(totals[key])}
              </GridCell>
            ))}
            <GridCell className={styles.fromTablet} />
          </GridRow>
        </GridFoot>
      ) : null}
    </DataGrid>
  );
};
