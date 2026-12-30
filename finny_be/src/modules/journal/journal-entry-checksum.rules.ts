import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';

/**
 * The canonical form a checksum is made from. An entry keeps the version it was made with, so that
 * the nightly check (QT-31 f) makes the same form again: a field dropped or moved, one more that
 * every entry has, and a change to how `contraAccountText` is worked out, is a new version next to
 * this one. What only some entries have goes at the end and is left out where there is none, as
 * `composeImportCells` does: the entries posted before keep the form they have.
 */
export const CHECKSUM_VERSION = 1;

const FOREIGN_DECIMALS = 2;
const RATE_DECIMALS = 6;

type TValue = string | number | null;
type TCell = TValue | boolean | readonly TValue[];

/**
 * The columns of a posted entry the checksum covers: all that QT-31 e does not leave out. Left out:
 * the status and the cancellation, who changed it last and when, the cash flow indicators, the
 * attached files; what MISA was given of it: `needsMisaReexport`, its rows in `misa_export_entries`
 * and, once it has one, the status and labels of its MISA version; and what is ours rather than the
 * entry's: `version`, `expectedDocumentNumber`, `idempotencyKey`, the version of the checksum.
 */
export interface IChecksumEntry {
  companyId: string;
  entryNumber: string | null;
  entryNumberSeq: number | null;
  kind: string;
  origin: string;
  postingDate: Date;
  fiscalYearId: string;
  periodId: string;
  documentDate: Date | null;
  documentTypeId: string | null;
  documentNumber: string | null;
  documentNumberSource: string;
  documentSequenceId: string | null;
  documentCycleKey: string | null;
  description: string;
  currencyCode: string;
  exchangeRate: Prisma.Decimal;
  templateId: string | null;
  inputMode: string;
  reversesEntryId: string | null;
  reversalBasis: string | null;
  copiedFromEntryId: string | null;
  copyKind: string | null;
  payrollImportId: string | null;
  payrollEmployeeId: string | null;
  entryImportId: string | null;
  entryImportRow: number | null;
  sourceModule: string | null;
  sourceDocumentType: string | null;
  sourceDocumentId: string | null;
  sourceEvent: string | null;
  sourceEventKey: string;
  totalAmount: Prisma.Decimal;
  revisionCount: number;
  createdById: string;
  createdAt: Date;
  postedById: string | null;
  postedAt: Date | null;
}

/** What the lines of an entry and those of its MISA version both have. */
interface IContentLine {
  lineNo: number;
  pairNo: number | null;
  accountId: string;
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  partnerId: string | null;
  partnerCodeAtPosting: string | null;
  employeeId: string | null;
  departmentId: string | null;
  expenseItemId: string | null;
  deductibleAtPosting: boolean | null;
  projectId: string | null;
  projectItemId: string | null;
  fundSourceId: string | null;
  foreignAmount: Prisma.Decimal | null;
  lineExchangeRate: Prisma.Decimal | null;
  rateType: string | null;
  suggestedBookRate: Prisma.Decimal | null;
  rateOverrideReason: string | null;
  description: string | null;
  contraAccountText: string;
  dueDate: Date | null;
  roundingAdjusted: boolean;
}

/**
 * Every column of a line but its id, the posting date it copies from the entry, and the import its
 * pair came from: that one is emptied when the import is deleted, on a posted entry too.
 */
export interface IChecksumLine extends IContentLine {
  entryImportRow: number | null;
  misaAccountCode: string | null;
}

/** A `date` column: Prisma reads it as midnight UTC. */
const formatDay = (value: Date | null): string | null =>
  value === null ? null : value.toISOString().slice(0, 10);

const formatMoment = (value: Date | null): string | null =>
  value === null ? null : value.toISOString();

/** With the decimals of its column, so that 25400 and 25400.000000 are the same value. */
const formatNumber = (value: Prisma.Decimal | null, decimals: number): string | null =>
  value === null ? null : value.toFixed(decimals);

/**
 * Where an entry or a line made of a file of the old MISA books comes from (UC 4.17): one cell more,
 * under a name of its own, so that it is never taken for another one added later.
 */
const composeImportCells = (...values: readonly TValue[]): TCell[] =>
  values.every((value) => value === null) ? [] : [['ENTRY_IMPORT', ...values]];

const composeEntryCells = (entry: IChecksumEntry): TCell[] => [
  entry.companyId,
  entry.entryNumber,
  entry.entryNumberSeq,
  entry.kind,
  entry.origin,
  formatDay(entry.postingDate),
  entry.fiscalYearId,
  entry.periodId,
  formatDay(entry.documentDate),
  entry.documentTypeId,
  entry.documentNumber,
  entry.documentNumberSource,
  entry.documentSequenceId,
  entry.documentCycleKey,
  entry.description,
  entry.currencyCode,
  formatNumber(entry.exchangeRate, RATE_DECIMALS),
  entry.templateId,
  entry.inputMode,
  entry.reversesEntryId,
  entry.reversalBasis,
  entry.copiedFromEntryId,
  entry.copyKind,
  entry.payrollImportId,
  entry.payrollEmployeeId,
  entry.sourceModule,
  entry.sourceDocumentType,
  entry.sourceDocumentId,
  entry.sourceEvent,
  entry.sourceEventKey,
  formatNumber(entry.totalAmount, 0),
  entry.revisionCount,
  entry.createdById,
  formatMoment(entry.createdAt),
  entry.postedById,
  formatMoment(entry.postedAt),
  ...composeImportCells(entry.entryImportId, entry.entryImportRow),
];

const composeLineCells = (line: IChecksumLine): TCell[] => [
  line.lineNo,
  line.pairNo,
  line.accountId,
  formatNumber(line.debit, 0),
  formatNumber(line.credit, 0),
  line.partnerId,
  line.partnerCodeAtPosting,
  line.employeeId,
  line.departmentId,
  line.expenseItemId,
  line.deductibleAtPosting,
  line.projectId,
  line.projectItemId,
  line.fundSourceId,
  formatNumber(line.foreignAmount, FOREIGN_DECIMALS),
  formatNumber(line.lineExchangeRate, RATE_DECIMALS),
  line.rateType,
  formatNumber(line.suggestedBookRate, RATE_DECIMALS),
  line.rateOverrideReason,
  line.description,
  line.contraAccountText,
  formatDay(line.dueDate),
  line.roundingAdjusted,
  ...composeImportCells(line.entryImportRow, line.misaAccountCode),
];

/**
 * The checksum of a posted entry (QT-31): SHA-256, in hex, of a JSON array in which every value has
 * its fixed place. Give it the rows as read back from the database in the same transaction, not
 * the ones about to be written: the database may have rounded or cut a value.
 */
export const computeEntryChecksum = (
  entry: IChecksumEntry,
  lines: readonly IChecksumLine[],
): string => {
  const ordered = [...lines].sort((a, b) => a.lineNo - b.lineNo);
  const form = [CHECKSUM_VERSION, composeEntryCells(entry), ordered.map(composeLineCells)];
  return createHash('sha256').update(JSON.stringify(form), 'utf8').digest('hex');
};

/** A line that says nothing of the file it came from, which the MISA version does not keep whole. */
export const withoutImport = <TLine extends IContentLine>(line: TLine): TLine & IChecksumLine => ({
  ...line,
  entryImportRow: null,
  misaAccountCode: null,
});

type TComparedEntry = IChecksumEntry & { lines: readonly IContentLine[] };

const NO_RATE = new Prisma.Decimal(0);

const composeContentChecksum = (entry: TComparedEntry): string =>
  computeEntryChecksum(
    { ...entry, exchangeRate: NO_RATE },
    entry.lines.map((line) => ({
      ...withoutImport(line),
      // While the rate was typed, every line of the entry had a kind of rate, one in dong too.
      rateType: line.foreignAmount === null ? null : line.rateType,
      lineExchangeRate: null,
      suggestedBookRate: null,
      rateOverrideReason: null,
      roundingAdjusted: false,
    })),
  );

/**
 * UC 4.5, 3b: an amendment that changes nothing. The rates are left out, being worked out of the
 * amounts: an entry posted while they were typed is still the same entry when it is sent back. So
 * is where a line came from: the MISA version of an entry does not keep it whole.
 */
export const isSameContent = (entry: TComparedEntry, amended: TComparedEntry): boolean =>
  composeContentChecksum(entry) === composeContentChecksum(amended);
