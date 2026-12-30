import {
  EJournalEntryOrigin,
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportEntryAmounts,
  IPayrollImportMark,
  IPayrollImportSkippedEmployee,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
  TPayrollColumnTotals,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { fromDateColumn } from '../../database/date-column';
import { IEntryViewOptions } from './journal-entry.view';
import { maskEntryDescription } from './journal-payroll.rules';
import { readBookedAmounts } from './payroll-import-entry.rules';
import { sumPayrollColumns } from './payroll-import-row.rules';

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

/** What the page of an import shows beyond the import itself. */
export interface IPayrollDetailParts {
  totals: IPayrollEntryTotals;
  /** With the employees named. */
  marks: IPayrollImportMark[];
  /** The rows of the file whose entry is still in the import. */
  entryRows: { amounts: Prisma.JsonValue }[];
  hasEntryImport: boolean;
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

/** All that the web before v0.4.0 has words for. */
const REASONS_OF_OLD_TABS: readonly EPayrollImportSkipReason[] = [
  EPayrollImportSkipReason.EmployeeNotFound,
  EPayrollImportSkipReason.EmployeeResigned,
];

/**
 * A tab opened before v0.4.0 takes one reason a row, of the two it knows, and shows no import
 * without it. A row left out for anything else goes under the first of them there, until the tab is
 * loaded again.
 */
const addReasonOfOldTabs = (row: IPayrollImportSkippedEmployee): IPayrollImportSkippedEmployee => ({
  ...row,
  reason:
    row.reasons.find(({ code }) => REASONS_OF_OLD_TABS.includes(code))?.code ??
    EPayrollImportSkipReason.EmployeeNotFound,
});

/** 1a: who may not see pay is told that the net pay does not match, not the two amounts. */
const maskSkippedRow = (row: IPayrollImportSkippedEmployee): IPayrollImportSkippedEmployee => ({
  ...row,
  reasons: row.reasons.map((reason) =>
    reason.code === EPayrollImportSkipReason.NetPayMismatch
      ? { code: reason.code, field: reason.field }
      : reason,
  ),
});

/**
 * QT-59 d: a mark leads to its draft, which is one person's pay. Who may not see pay is told neither
 * whose it is nor the department the file gives them.
 */
const maskMark = ({ params, ...mark }: IPayrollImportMark): IPayrollImportMark => ({
  ...mark,
  employeeCode: null,
  params: mark.code === EPayrollImportMarkCode.DepartmentInvalid ? {} : params,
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

/** The columns of the entry table, out of those of the file. */
const toEntryColumns = (amounts: TPayrollColumnTotals): IPayrollImportEntryAmounts => ({
  salary: amounts.salary,
  allowance: amounts.allowance,
  employeeInsurance:
    amounts.employeeSocialInsurance +
    amounts.employeeHealthInsurance +
    amounts.employeeUnemploymentInsurance,
  personalIncomeTax: amounts.personalIncomeTax,
  netPay: amounts.netPay,
});

const sumEntryRows = (
  row: TDetailRow,
  { totals, entryRows }: IPayrollDetailParts,
): IPayrollImportEntryAmounts | null => {
  if (entryRows.length > 0) {
    return toEntryColumns(
      sumPayrollColumns(
        entryRows.map(({ amounts }) => ({ amounts: columnTotalsSchema.parse(amounts) })),
      ),
    );
  }
  // Made before v0.4.0, it kept no row: the file says as much until one of its drafts is deleted.
  return totals.entryCount === row.employeeCount
    ? toEntryColumns(columnTotalsSchema.parse(row.columnTotals))
    : null;
};

export const toPayrollImportDetail = (
  row: TDetailRow,
  parts: IPayrollDetailParts,
  options: IEntryViewOptions,
): IPayrollImportDetail => {
  const { canSeePayroll } = options;
  const { totals, marks, hasEntryImport } = parts;
  const skipped = readSkippedRows(row).map(addReasonOfOldTabs);
  return {
    ...toPayrollImport(row, totals, options),
    columnTotals: canSeePayroll ? columnTotalsSchema.parse(row.columnTotals) : null,
    entryTotals: canSeePayroll ? sumEntryRows(row, parts) : null,
    skipped: canSeePayroll ? skipped : skipped.map(maskSkippedRow),
    marks: canSeePayroll ? marks : marks.map(maskMark),
    hasEntryImport,
    postedBy: row.postedBy,
    postedAt: row.postedAt?.toISOString() ?? null,
    cancelledBy: row.cancelledBy,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancelReason: row.cancelReason,
  };
};

const toEntryAmounts = ({ payrollImportRow, lines }: TEntryRow): IPayrollImportEntryAmounts =>
  payrollImportRow === null
    ? readBookedAmounts(
        lines.map(({ account, debit, credit }) => ({
          accountCode: account.code,
          debit: debit.toNumber(),
          credit: credit.toNumber(),
        })),
      )
    : toEntryColumns(columnTotalsSchema.parse(payrollImportRow.amounts));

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
