import { ACCOUNTING_CURRENCY, IMisaExport } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { computeEntryChecksum } from './journal-entry-checksum.rules';
import { SAVED_ENTRY_SELECT, SAVED_LINE_SELECT } from './journal-entry-saved';
import { IMisaEarlierRow, IMisaPeriodEntry } from './misa-export.rules';
import { MISA_HEADER_SELECT, MISA_STANDING_SELECT, readMisaHeader } from './misa-version-content';

export const MISA_EXPORT_SELECT = {
  id: true,
  exportNo: true,
  periodId: true,
  onlyNew: true,
  entryCount: true,
  lineCount: true,
  manualEntryCount: true,
  storedFile: { select: { fileName: true } },
  exportedBy: { select: { id: true, name: true } },
  exportedAt: true,
} satisfies Prisma.MisaExportSelect;

export const toMisaExport = ({
  storedFile,
  exportedAt,
  ...row
}: Prisma.MisaExportGetPayload<{ select: typeof MISA_EXPORT_SELECT }>): IMisaExport => ({
  ...row,
  fileName: storedFile.fileName,
  exportedAt: exportedAt.toISOString(),
});

/** What moves with any change of an entry, in the original books or in their MISA version. */
export const READ_STATE_SELECT = {
  id: true,
  status: true,
  checksum: true,
  misaVersion: { select: { version: true, originalChanges: true, isClosed: true } },
} satisfies Prisma.JournalEntrySelect;

export type TMisaReadState = Prisma.JournalEntryGetPayload<{ select: typeof READ_STATE_SELECT }>;

const PARTNER_SELECT = { id: true, code: true } satisfies Prisma.PartnerSelect;

const LINES = {
  orderBy: { lineNo: 'asc' },
  select: {
    ...SAVED_LINE_SELECT,
    account: { select: { code: true } },
    partner: { select: { ...PARTNER_SELECT, mergedInto: { select: PARTNER_SELECT } } },
  },
} satisfies Prisma.JournalEntry$linesArgs;

/** An entry with the content of both its versions, as an export reads it. */
export const EXPORTED_ENTRY_SELECT = {
  ...SAVED_ENTRY_SELECT,
  lines: LINES,
  checksum: true,
  needsMisaReexport: true,
  misaVersion: {
    select: { ...MISA_STANDING_SELECT.misaVersion.select, ...MISA_HEADER_SELECT, lines: LINES },
  },
} satisfies Prisma.JournalEntrySelect;

export type TExportedEntryRow = Prisma.JournalEntryGetPayload<{
  select: typeof EXPORTED_ENTRY_SELECT;
}>;

export const toReadState = ({
  id,
  status,
  checksum,
  misaVersion,
}: TExportedEntryRow): TMisaReadState => ({
  id,
  status,
  checksum,
  misaVersion:
    misaVersion === null
      ? null
      : {
          version: misaVersion.version,
          originalChanges: misaVersion.originalChanges,
          isClosed: misaVersion.isClosed,
        },
});

/** The columns an amendment of the original changes and the MISA version has none of its own for. */
const OF_THE_ORIGINAL = {
  fiscalYearId: '',
  documentNumberSource: '',
  documentSequenceId: null,
  documentCycleKey: null,
  exchangeRate: new Prisma.Decimal(0),
  templateId: null,
  revisionCount: 0,
  postedById: null,
  postedAt: null,
};

/**
 * The entry as the MISA version has it. Its checksum tells one export of it from the next: that of
 * the original until someone edits the entry there, then one of what the edit holds. The original
 * may be amended and the edit kept over it (UC 4.20): what MISA was given is still right.
 */
const readContent = (row: TExportedEntryRow) => {
  const { misaVersion, ...original } = row;
  if (misaVersion?.isEdited !== true) {
    return original;
  }
  const { lines } = misaVersion;
  const edited = { ...original, ...readMisaHeader(misaVersion), lines };
  return { ...edited, checksum: computeEntryChecksum({ ...edited, ...OF_THE_ORIGINAL }, lines) };
};

/** An entry that has left draft has a number and a checksum: the database holds to it. */
export const toPeriodEntry = (row: TExportedEntryRow): IMisaPeriodEntry => {
  const { id, status, entryNumber, entryNumberSeq, checksum, ...content } = readContent(row);
  if (entryNumber === null || entryNumberSeq === null || checksum === null) {
    throw new Error(`Journal entry ${id} is in the books without a number or a checksum`);
  }
  return {
    id,
    status,
    entryNumber,
    entryNumberSeq,
    checksum,
    postingDate: fromDateColumn(content.postingDate),
    documentDate: fromDateColumn(content.documentDate ?? content.postingDate),
    description: content.description,
    lines: content.lines.map(
      ({ lineNo, pairNo, account, partner, foreignAmount, debit, credit, ...line }) => {
        // QT-89, FIN-03 QT-13.7: the partner a merged one went into, on MISA as here.
        const kept = partner?.mergedInto ?? partner;
        return {
          lineNo,
          pairNo,
          accountId: line.accountId,
          accountCode: account.code,
          debit: debit.toNumber(),
          credit: credit.toNumber(),
          partnerId: kept?.id ?? null,
          partnerCode: kept?.code ?? null,
          departmentId: line.departmentId,
          expenseItemId: line.expenseItemId,
          currencyCode: foreignAmount === null ? ACCOUNTING_CURRENCY : content.currencyCode,
          description: line.description,
        };
      },
    ),
  };
};

export const EARLIER_ROW_SELECT = {
  journalEntryId: true,
  sheet: true,
  checksumAtExport: true,
  statusAtExport: true,
  misaExport: { select: { exportNo: true, periodId: true } },
} satisfies Prisma.MisaExportEntrySelect;

export const toEarlierRow = ({
  misaExport,
  ...row
}: Prisma.MisaExportEntryGetPayload<{ select: typeof EARLIER_ROW_SELECT }>): IMisaEarlierRow => ({
  ...row,
  ...misaExport,
});
