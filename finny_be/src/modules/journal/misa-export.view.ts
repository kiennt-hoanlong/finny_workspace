import { ACCOUNTING_CURRENCY, IMisaExport } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { computeEntryChecksum, withoutImport } from './journal-entry-checksum.rules';
import { SAVED_ENTRY_SELECT, SAVED_LINE_SELECT } from './journal-entry-saved';
import { partyDimensionOf } from './ledger-balance.rules';
import { pairLinesOfFile } from './misa-export-file-pairs.rules';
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
    account: { select: { code: true, tracksPartner: true, requiresEmployee: true } },
    partner: { select: { ...PARTNER_SELECT, mergedInto: { select: PARTNER_SELECT } } },
    employee: { select: { code: true } },
  },
} satisfies Prisma.JournalEntry$linesArgs;

/** An entry with the content of both its versions, as an export reads it. */
export const EXPORTED_ENTRY_SELECT = {
  ...SAVED_ENTRY_SELECT,
  lines: { ...LINES, select: { ...LINES.select, entryImportId: true, entryImportRow: true } },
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
  return {
    ...edited,
    // That version does not keep where a line came from.
    lines: lines.map((line) => ({ ...line, entryImportId: null, entryImportRow: null })),
    checksum: computeEntryChecksum({ ...edited, ...OF_THE_ORIGINAL }, lines.map(withoutImport)),
  };
};

type TExportedLine = TExportedEntryRow['lines'][number];

/** QT-89, FIN-03 QT-13.7: the partner a merged one went into, on MISA as here. */
const findKeptPartner = ({ partner }: Pick<TExportedLine, 'partner'>) =>
  partner?.mergedInto ?? partner;

/**
 * "Đối tượng": the partner or the employee of the line. One that names both goes by whom its
 * account is kept for, as the balances by party do: an advance is owed by the person.
 */
const pickPartyCode = (line: Pick<TExportedLine, 'account' | 'partner' | 'employee'>) => {
  const [partner, employee] = [findKeptPartner(line), line.employee];
  const party =
    partyDimensionOf(line.account) === 'EMPLOYEE' ? (employee ?? partner) : (partner ?? employee);
  return party?.code ?? null;
};

/**
 * An entry that has left draft has its numbers and a checksum: the database, and the edit in the
 * MISA version, hold to it.
 */
export const toPeriodEntry = (row: TExportedEntryRow): IMisaPeriodEntry => {
  const { id, status, entryNumber, entryNumberSeq, checksum, documentNumber, ...content } =
    readContent(row);
  if (
    entryNumber === null ||
    entryNumberSeq === null ||
    checksum === null ||
    documentNumber === null
  ) {
    throw new Error(`Journal entry ${id} is in the books without its numbers or a checksum`);
  }
  const lines = content.lines.map((line) => ({
    ...line,
    debit: line.debit.toNumber(),
    credit: line.credit.toNumber(),
  }));
  const pairNos = pairLinesOfFile(lines);
  return {
    id,
    status,
    entryNumber,
    entryNumberSeq,
    checksum,
    postingDate: fromDateColumn(content.postingDate),
    documentDate: fromDateColumn(content.documentDate ?? content.postingDate),
    documentNumber,
    description: content.description,
    currencyCode: content.currencyCode,
    lines: lines.map((line, index) => ({
      lineNo: line.lineNo,
      pairNo: pairNos[index] ?? null,
      accountId: line.accountId,
      accountCode: line.account.code,
      debit: line.debit,
      credit: line.credit,
      foreignAmount: line.foreignAmount,
      lineExchangeRate: line.lineExchangeRate,
      partnerId: findKeptPartner(line)?.id ?? null,
      partyCode: pickPartyCode(line),
      departmentId: line.departmentId,
      expenseItemId: line.expenseItemId,
      currencyCode: line.foreignAmount === null ? ACCOUNTING_CURRENCY : content.currencyCode,
      description: line.description,
    })),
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
