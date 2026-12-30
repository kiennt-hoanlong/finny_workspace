import {
  EJournalEntryOrigin,
  EPayrollImportColumn,
  EPayrollImportSkipReason,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportEntryAmounts,
  IPayrollImportMark,
  IPayrollImportSkippedEmployee,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { fromDateColumn } from '../../database/date-column';
import { IEntryViewOptions } from './journal-entry.view';
import { maskEntryDescription } from './journal-payroll.rules';
import { readBookedAmounts } from './payroll-import-entry.rules';

const USER_REF = { select: { id: true, name: true } } as const;

export const PAYROLL_IMPORT_SELECT = {
  id: true,
  salaryMonth: true,
  storedFile: { select: { fileName: true } },
  createdBy: USER_REF,
  createdAt: true,
  employeeCount: true,
  skippedCount: true,
  status: true,
  version: true,
} satisfies Prisma.PayrollImportSelect;

/** The rows of the file that were left out, by row. */
export const PAYROLL_SKIPPED_ROWS = {
  where: { amounts: { equals: Prisma.DbNull } },
  orderBy: { lineNo: 'asc' },
  select: { lineNo: true, employeeCode: true, jobTitle: true, skipReasons: true },
} satisfies Prisma.PayrollImport$rowsArgs;

export const PAYROLL_IMPORT_DETAIL_SELECT = {
  ...PAYROLL_IMPORT_SELECT,
  columnTotals: true,
  rows: PAYROLL_SKIPPED_ROWS,
  skippedRows: true,
  postedBy: USER_REF,
  postedAt: true,
  cancelledBy: USER_REF,
  cancelledAt: true,
  cancelReason: true,
} satisfies Prisma.PayrollImportSelect;

export const PAYROLL_IMPORT_ENTRY_SELECT = {
  id: true,
  entryNumber: true,
  postingDate: true,
  status: true,
  description: true,
  totalAmount: true,
  postedAt: true,
  payrollEmployee: { select: { id: true, code: true, fullName: true } },
  payrollImportRow: { select: { lineNo: true, amounts: true } },
  lines: {
    select: {
      employeeId: true,
      employeeNameLogSeq: true,
      debit: true,
      credit: true,
      account: { select: { code: true } },
    },
  },
} satisfies Prisma.JournalEntrySelect;

type TImportRow = Prisma.PayrollImportGetPayload<{ select: typeof PAYROLL_IMPORT_SELECT }>;
type TDetailRow = Prisma.PayrollImportGetPayload<{ select: typeof PAYROLL_IMPORT_DETAIL_SELECT }>;
type TEntryRow = Prisma.JournalEntryGetPayload<{ select: typeof PAYROLL_IMPORT_ENTRY_SELECT }>;

/** What the entries of an import come to as they are now. */
export interface IPayrollEntryTotals {
  entryCount: number;
  draftCount: number;
  /** In debits. */
  totalAmount: number;
}

/** The JSON columns, as the import wrote them. */
const columnTotalsSchema = z.record(z.enum(PAYROLL_IMPORT_AMOUNT_COLUMNS), z.number());
const skipReasonsSchema = z.array(
  z.object({
    code: z.enum(EPayrollImportSkipReason),
    field: z.enum(EPayrollImportColumn).optional(),
    params: z
      .record(z.string(), z.union([z.string(), z.number(), z.null(), z.array(z.string())]))
      .optional(),
  }),
);
/** Of an import made before v0.4.0: one reason a row, on the import itself. */
const skippedRowsSchema = z.array(
  z.object({
    lineNo: z.number(),
    employeeCode: z.string(),
    jobTitle: z.string().nullable(),
    reason: z.enum(EPayrollImportSkipReason),
  }),
);

/** `YYYY-MM` of the first day of a salary month. */
export const toSalaryMonth = (firstDay: Date): string => fromDateColumn(firstDay).slice(0, 7);

/** The rows of the file left out, whichever way the import kept them. */
export const readSkippedRows = ({
  rows,
  skippedRows,
}: Pick<TDetailRow, 'rows' | 'skippedRows'>): IPayrollImportSkippedEmployee[] => [
  ...rows.map(({ skipReasons, ...row }) => ({
    ...row,
    reasons: skipReasonsSchema.parse(skipReasons),
  })),
  ...skippedRowsSchema
    .parse(skippedRows)
    .map(({ reason, ...row }) => ({ ...row, reasons: [{ code: reason }] })),
];

/** 1a: who may not see pay is told that the net pay does not match, not the two amounts. */
const maskSkippedRow = (row: IPayrollImportSkippedEmployee): IPayrollImportSkippedEmployee => ({
  ...row,
  reasons: row.reasons.map((reason) =>
    reason.code === EPayrollImportSkipReason.NetPayMismatch
      ? { code: reason.code, field: reason.field }
      : reason,
  ),
});

export const toPayrollImport = (
  row: TImportRow,
  { entryCount, draftCount, totalAmount }: IPayrollEntryTotals,
  { canSeePayroll }: IEntryViewOptions,
): IPayrollImport => ({
  id: row.id,
  salaryMonth: toSalaryMonth(row.salaryMonth),
  fileName: row.storedFile.fileName,
  createdBy: row.createdBy,
  createdAt: row.createdAt.toISOString(),
  employeeCount: row.employeeCount,
  skippedCount: row.skippedCount,
  entryCount,
  draftCount,
  status: row.status,
  totalAmount: canSeePayroll ? totalAmount : null,
  payrollMasked: !canSeePayroll,
  version: row.version,
});

/** `marks`: with the employees named. */
export const toPayrollImportDetail = (
  row: TDetailRow,
  { totals, marks }: { totals: IPayrollEntryTotals; marks: IPayrollImportMark[] },
  options: IEntryViewOptions,
): IPayrollImportDetail => {
  const { canSeePayroll } = options;
  const skipped = readSkippedRows(row);
  return {
    ...toPayrollImport(row, totals, options),
    columnTotals: canSeePayroll ? columnTotalsSchema.parse(row.columnTotals) : null,
    skipped: canSeePayroll ? skipped : skipped.map(maskSkippedRow),
    // QT-59 d: a mark leads to its draft, which is one person's pay.
    marks: canSeePayroll ? marks : marks.map((mark) => ({ ...mark, employeeCode: null })),
    postedBy: row.postedBy,
    postedAt: row.postedAt?.toISOString() ?? null,
    cancelledBy: row.cancelledBy,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancelReason: row.cancelReason,
  };
};

const toEntryAmounts = ({ payrollImportRow, lines }: TEntryRow): IPayrollImportEntryAmounts => {
  if (payrollImportRow === null) {
    return readBookedAmounts(
      lines.map(({ account, debit, credit }) => ({
        accountCode: account.code,
        debit: debit.toNumber(),
        credit: credit.toNumber(),
      })),
    );
  }
  const amounts = columnTotalsSchema.parse(payrollImportRow.amounts);
  return {
    salary: amounts.salary,
    allowance: amounts.allowance,
    employeeInsurance:
      amounts.employeeSocialInsurance +
      amounts.employeeHealthInsurance +
      amounts.employeeUnemploymentInsurance,
    personalIncomeTax: amounts.personalIncomeTax,
    netPay: amounts.netPay,
  };
};

/** QT-59 d: an entry is one person's pay, so who it is of goes with how much. */
export const toPayrollImportEntry = (
  row: TEntryRow,
  options: IEntryViewOptions,
): IPayrollImportEntry => {
  const { canSeePayroll } = options;
  const { payrollEmployee: employee } = row;
  return {
    id: row.id,
    lineNo: row.payrollImportRow?.lineNo ?? null,
    entryNumber: row.entryNumber,
    postingDate: fromDateColumn(row.postingDate),
    status: row.status,
    employee:
      canSeePayroll && employee !== null
        ? { id: employee.id, code: employee.code, name: employee.fullName }
        : null,
    description: maskEntryDescription(
      { origin: EJournalEntryOrigin.PayrollImport, description: row.description },
      options,
    ),
    amounts: canSeePayroll ? toEntryAmounts(row) : null,
    totalAmount: canSeePayroll ? row.totalAmount.toNumber() : null,
    payrollMasked: !canSeePayroll,
  };
};
