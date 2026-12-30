import { foldSearchText } from '@finny/shared';
import { IEntryImportReferences } from './entry-import-line.rules';
import { IEntryImportCheckedRow } from './entry-import-row.rules';
import { PAYABLE_TO_EMPLOYEES } from './journal-payroll.rules';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';

const isPayrollRow = (
  { row, lines }: IEntryImportCheckedRow,
  { expenseItems }: Pick<IEntryImportReferences, 'expenseItems'>,
): boolean => {
  const accountCodes = [
    ...[row.debit, row.credit].flatMap(({ accountCode, misaAccountCode }) => [
      accountCode,
      misaAccountCode,
    ]),
    ...lines.map(({ account }) => account.code),
  ];
  return (
    expenseItems.get(foldSearchText(row.expenseItemName))?.code === PAYROLL_EXPENSE_ITEM_CODE ||
    accountCodes.some((code) => code.startsWith(PAYABLE_TO_EMPLOYEES))
  );
};

/**
 * QT-59 d: whether a file says what people are paid. The account goes by the old books too, before
 * a Finny one is chosen for it: both know what is owed to employees by one number.
 */
export const hasPayrollRow = (
  rows: readonly IEntryImportCheckedRow[],
  references: Pick<IEntryImportReferences, 'expenseItems'>,
): boolean => rows.some((row) => isPayrollRow(row, references));
