import { EJournalEntryStatus, IJournalEntryInput, IJournalEntryLineInput } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { ISavedBookRates } from './journal-book-rate.rules';
import { ISavedReferences } from './journal-issue.reference.rules';
import { ILineRate } from './journal-line.rules';

/**
 * Every column the checksum reads of a line that the MISA version of the entry has too, with its
 * id. An original line has two more, see `SAVED_ENTRY_SELECT`.
 */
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
  entryImportId: true,
  entryImportRow: true,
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
  lines: {
    orderBy: { lineNo: 'asc' },
    select: { ...SAVED_LINE_SELECT, entryImportRow: true, misaAccountCode: true },
  },
} satisfies Prisma.JournalEntrySelect;

/** A draft with the files attached to it: all that its form sends back. */
export const SAVED_DRAFT_SELECT = {
  ...SAVED_ENTRY_SELECT,
  attachments: {
    where: { detachedAt: null },
    select: { id: true, storedFileId: true, purpose: true, fileCategory: true, note: true },
  },
} satisfies Prisma.JournalEntrySelect;

export type TSavedEntry = Prisma.JournalEntryGetPayload<{ select: typeof SAVED_ENTRY_SELECT }>;
export type TSavedLine = Prisma.JournalEntryLineGetPayload<{ select: typeof SAVED_LINE_SELECT }>;

/** What a form is filled with: the lines are those of the entry, or of its MISA version. */
export type TSavedContent = Omit<TSavedEntry, 'lines'> & { lines: readonly TSavedLine[] };

const formatDay = (value: Date | null): string | null =>
  value === null ? null : fromDateColumn(value);

/** With the decimals of the column, as the form sends them back. */
const formatDecimal = (value: Prisma.Decimal | null, decimals: number): string | null =>
  value === null ? null : value.toFixed(decimals);

/** A saved line as the form would send it again, with the rate saved on it. */
export const toLineInput = (line: TSavedLine): IJournalEntryLineInput & ILineRate => ({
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
  description: line.description,
});

/** The entry as the form would send it again, without files and chosen indicators. */
export const toEntryInput = (
  entry: TSavedContent,
): IJournalEntryInput & { lines: ReturnType<typeof toLineInput>[] } => ({
  postingDate: fromDateColumn(entry.postingDate),
  documentDate: formatDay(entry.documentDate),
  documentTypeId: entry.documentTypeId,
  documentNumberSource: entry.documentNumberSource,
  documentNumber: entry.documentNumber,
  expectedDocumentNumber: entry.expectedDocumentNumber,
  description: entry.description,
  currencyCode: entry.currencyCode,
  templateId: entry.templateId,
  inputMode: entry.inputMode,
  lines: entry.lines.map(toLineInput),
  attachments: [],
  cashFlowOverrides: [],
});

/** Data-design 5.1 step 2: what the saved entry points to, some of it out of use since. */
export const toSavedReferences = (
  entry: Pick<TSavedContent, 'status' | 'currencyCode' | 'lines'>,
): ISavedReferences => ({
  isDraft: entry.status === EJournalEntryStatus.Draft,
  currencyCode: entry.currencyCode,
  lines: new Map(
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
  ),
});

/** What the dong of each saved line were filled in at, for a line saved again as it was. */
export const toSavedBookRates = (
  entry: Pick<TSavedContent, 'postingDate' | 'lines'>,
): ISavedBookRates => ({
  postingDate: fromDateColumn(entry.postingDate),
  lines: new Map(
    entry.lines.map((line) => [
      line.id,
      { ...toLineInput(line), suggestedBookRate: formatDecimal(line.suggestedBookRate, 6) },
    ]),
  ),
});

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
    | 'templateId'
    | 'inputMode'
  > & { lines: readonly (IJournalEntryLineInput & ILineRate)[] },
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
