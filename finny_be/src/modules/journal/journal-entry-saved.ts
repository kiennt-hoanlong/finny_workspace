import { IJournalEntryInput, IJournalEntryLineInput } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { TLineReferenceValues } from './journal-issue.reference.rules';
import { IIssueLine } from './journal-issue.rules';

/** Every column of a line the checksum reads (`IChecksumLine`), with its id. */
export const SAVED_LINE_SELECT = {
  id: true,
  lineNo: true,
  pairNo: true,
  accountId: true,
  debit: true,
  credit: true,
  partnerId: true,
  partnerCodeAtPosting: true,
  employeeId: true,
  departmentId: true,
  expenseItemId: true,
  deductibleAtPosting: true,
  projectId: true,
  projectItemId: true,
  fundSourceId: true,
  foreignAmount: true,
  lineExchangeRate: true,
  rateType: true,
  suggestedBookRate: true,
  rateOverrideReason: true,
  description: true,
  contraAccountText: true,
  dueDate: true,
  roundingAdjusted: true,
} satisfies Prisma.JournalEntryLineSelect;

/**
 * An entry as a write reads it back from the books, once its row is locked: every column the
 * checksum reads (`IChecksumEntry`), what the write checks, and its lines in order.
 */
export const SAVED_ENTRY_SELECT = {
  id: true,
  companyId: true,
  status: true,
  version: true,
  entryNumber: true,
  entryNumberSeq: true,
  kind: true,
  origin: true,
  postingDate: true,
  fiscalYearId: true,
  periodId: true,
  documentDate: true,
  documentTypeId: true,
  documentNumber: true,
  expectedDocumentNumber: true,
  documentNumberSource: true,
  documentSequenceId: true,
  documentCycleKey: true,
  description: true,
  currencyCode: true,
  exchangeRate: true,
  templateId: true,
  inputMode: true,
  reversesEntryId: true,
  reversalBasis: true,
  copiedFromEntryId: true,
  copyKind: true,
  payrollImportId: true,
  payrollEmployeeId: true,
  sourceModule: true,
  sourceDocumentType: true,
  sourceDocumentId: true,
  sourceEvent: true,
  sourceEventKey: true,
  totalAmount: true,
  revisionCount: true,
  createdById: true,
  createdAt: true,
  postedById: true,
  postedAt: true,
  lines: { orderBy: { lineNo: 'asc' }, select: SAVED_LINE_SELECT },
} satisfies Prisma.JournalEntrySelect;

export type TSavedEntry = Prisma.JournalEntryGetPayload<{ select: typeof SAVED_ENTRY_SELECT }>;
export type TSavedLine = TSavedEntry['lines'][number];

const formatDay = (value: Date | null): string | null =>
  value === null ? null : fromDateColumn(value);

/** With the decimals of the column, as the form sends them back. */
const formatDecimal = (value: Prisma.Decimal | null, decimals: number): string | null =>
  value === null ? null : value.toFixed(decimals);

export const toLineInput = (line: TSavedLine): IJournalEntryLineInput => ({
  id: line.id,
  pairNo: line.pairNo,
  accountId: line.accountId,
  debit: line.debit.toNumber(),
  credit: line.credit.toNumber(),
  partnerId: line.partnerId,
  employeeId: line.employeeId,
  departmentId: line.departmentId,
  expenseItemId: line.expenseItemId,
  projectId: line.projectId,
  projectItemId: line.projectItemId,
  fundSourceId: line.fundSourceId,
  dueDate: formatDay(line.dueDate),
  foreignAmount: formatDecimal(line.foreignAmount, 2),
  lineExchangeRate: formatDecimal(line.lineExchangeRate, 6),
  rateType: line.rateType,
  rateOverrideReason: line.rateOverrideReason,
  description: line.description,
});

/** A saved line as the checks read it at posting: with the book rate saved (M-09). */
export const toIssueLine = (line: TSavedLine): IIssueLine => ({
  ...toLineInput(line),
  suggestedBookRate: formatDecimal(line.suggestedBookRate, 6),
});

/** The entry as the form would send it again, without files and chosen indicators. */
export const toEntryInput = (entry: TSavedEntry): IJournalEntryInput => ({
  postingDate: fromDateColumn(entry.postingDate),
  documentDate: formatDay(entry.documentDate),
  documentTypeId: entry.documentTypeId,
  documentNumberSource: entry.documentNumberSource,
  documentNumber: entry.documentNumber,
  expectedDocumentNumber: entry.expectedDocumentNumber,
  description: entry.description,
  currencyCode: entry.currencyCode,
  exchangeRate: entry.exchangeRate.toFixed(6),
  templateId: entry.templateId,
  inputMode: entry.inputMode,
  lines: entry.lines.map(toLineInput),
  attachments: [],
  cashFlowOverrides: [],
});

/** Data-design 5.1 step 2: what each saved line points to, kept even if out of use since. */
export const toSavedReferences = (entry: TSavedEntry): Map<string, TLineReferenceValues> =>
  new Map(
    entry.lines.map((line) => [
      line.id,
      {
        accountId: line.accountId,
        partnerId: line.partnerId,
        employeeId: line.employeeId,
        departmentId: line.departmentId,
        expenseItemId: line.expenseItemId,
        projectId: line.projectId,
        projectItemId: line.projectItemId,
        fundSourceId: line.fundSourceId,
      },
    ]),
  );

/** What the audit log keeps of a draft (FIN-21 QT-02): the entry and its lines. */
export const composeEntrySnapshot = (
  entry: Pick<
    IJournalEntryInput,
    | 'postingDate'
    | 'documentDate'
    | 'documentTypeId'
    | 'documentNumberSource'
    | 'documentNumber'
    | 'expectedDocumentNumber'
    | 'description'
    | 'currencyCode'
    | 'exchangeRate'
    | 'templateId'
    | 'inputMode'
  > & { lines: readonly IJournalEntryLineInput[] },
  totalAmount: number,
): Record<string, unknown> => ({
  postingDate: entry.postingDate,
  documentDate: entry.documentDate,
  documentTypeId: entry.documentTypeId,
  documentNumberSource: entry.documentNumberSource,
  documentNumber: entry.documentNumber,
  expectedDocumentNumber: entry.expectedDocumentNumber,
  description: entry.description,
  currencyCode: entry.currencyCode,
  exchangeRate: entry.exchangeRate,
  templateId: entry.templateId,
  inputMode: entry.inputMode,
  totalAmount,
  lines: entry.lines.map((line, index) => ({
    lineNo: index + 1,
    pairNo: line.pairNo,
    accountId: line.accountId,
    debit: line.debit,
    credit: line.credit,
    partnerId: line.partnerId,
    employeeId: line.employeeId,
    departmentId: line.departmentId,
    expenseItemId: line.expenseItemId,
    projectId: line.projectId,
    projectItemId: line.projectItemId,
    fundSourceId: line.fundSourceId,
    dueDate: line.dueDate,
    foreignAmount: line.foreignAmount,
    lineExchangeRate: line.lineExchangeRate,
    rateType: line.rateType,
    description: line.description,
  })),
});
