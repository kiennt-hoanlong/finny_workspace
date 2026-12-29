import {
  EJournalEntryOrigin,
  EPayrollImportSkipReason,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { fromDateColumn } from '../../database/date-column';
import { IEntryViewOptions } from './journal-entry.view';
import { maskEntryDescription } from './journal-payroll.rules';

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

export const PAYROLL_IMPORT_DETAIL_SELECT = {
  ...PAYROLL_IMPORT_SELECT,
  columnTotals: true,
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
  // Every line of the entry was posted at once: any one tells the name of that day.
  lines: { where: { employeeId: { not: null } }, take: 1, select: { employeeNameLogSeq: true } },
} satisfies Prisma.JournalEntrySelect;

type TImportRow = Prisma.PayrollImportGetPayload<{ select: typeof PAYROLL_IMPORT_SELECT }>;
type TDetailRow = Prisma.PayrollImportGetPayload<{ select: typeof PAYROLL_IMPORT_DETAIL_SELECT }>;
type TEntryRow = Prisma.JournalEntryGetPayload<{ select: typeof PAYROLL_IMPORT_ENTRY_SELECT }>;

/** The two JSON columns, as the import wrote them. */
const columnTotalsSchema = z.record(z.enum(PAYROLL_IMPORT_AMOUNT_COLUMNS), z.number());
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

/** `totalAmount`: the debit total of the entries as they are now. */
export const toPayrollImport = (
  row: TImportRow,
  totalAmount: number,
  { canSeePayroll }: IEntryViewOptions,
): IPayrollImport => ({
  id: row.id,
  salaryMonth: toSalaryMonth(row.salaryMonth),
  fileName: row.storedFile.fileName,
  createdBy: row.createdBy,
  createdAt: row.createdAt.toISOString(),
  employeeCount: row.employeeCount,
  skippedCount: row.skippedCount,
  status: row.status,
  totalAmount: canSeePayroll ? totalAmount : null,
  payrollMasked: !canSeePayroll,
  version: row.version,
});

export const toPayrollImportDetail = (
  row: TDetailRow,
  totalAmount: number,
  options: IEntryViewOptions,
): IPayrollImportDetail => ({
  ...toPayrollImport(row, totalAmount, options),
  columnTotals: options.canSeePayroll ? columnTotalsSchema.parse(row.columnTotals) : null,
  skipped: skippedRowsSchema.parse(row.skippedRows),
  postedBy: row.postedBy,
  postedAt: row.postedAt?.toISOString() ?? null,
  cancelledBy: row.cancelledBy,
  cancelledAt: row.cancelledAt?.toISOString() ?? null,
  cancelReason: row.cancelReason,
});

/** QT-59 d: an entry is one person's pay, so who it is of goes with how much. */
export const toPayrollImportEntry = (
  row: TEntryRow,
  options: IEntryViewOptions,
): IPayrollImportEntry => {
  const { canSeePayroll } = options;
  const { payrollEmployee: employee } = row;
  return {
    id: row.id,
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
    totalAmount: canSeePayroll ? row.totalAmount.toNumber() : null,
    payrollMasked: !canSeePayroll,
  };
};
