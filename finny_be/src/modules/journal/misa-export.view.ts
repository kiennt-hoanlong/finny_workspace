import { ACCOUNTING_CURRENCY, EJournalEntryStatus, IMisaExport } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IMisaEarlierRow, IMisaEntryState, IMisaPeriodEntry } from './misa-export.rules';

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

export const ENTRY_STATE_SELECT = {
  id: true,
  entryNumber: true,
  entryNumberSeq: true,
  postingDate: true,
  status: true,
  checksum: true,
  needsMisaReexport: true,
} satisfies Prisma.JournalEntrySelect;

type TEntryStateRow = Prisma.JournalEntryGetPayload<{ select: typeof ENTRY_STATE_SELECT }>;

/** An entry that has left draft has a number and a checksum: the database holds to it. */
export const toEntryState = ({
  id,
  entryNumber,
  entryNumberSeq,
  postingDate,
  status,
  checksum,
}: TEntryStateRow): IMisaEntryState => {
  if (entryNumber === null || entryNumberSeq === null || checksum === null) {
    throw new Error(`Journal entry ${id} is in the books without a number or a checksum`);
  }
  return {
    id,
    entryNumber,
    entryNumberSeq,
    postingDate: fromDateColumn(postingDate),
    status,
    checksum,
  };
};

const PARTNER_SELECT = { id: true, code: true } satisfies Prisma.PartnerSelect;

export const PERIOD_ENTRY_SELECT = {
  ...ENTRY_STATE_SELECT,
  documentDate: true,
  description: true,
  currencyCode: true,
  lines: {
    orderBy: { lineNo: 'asc' },
    select: {
      lineNo: true,
      pairNo: true,
      accountId: true,
      account: { select: { code: true } },
      debit: true,
      credit: true,
      partner: { select: { ...PARTNER_SELECT, mergedInto: { select: PARTNER_SELECT } } },
      departmentId: true,
      expenseItemId: true,
      foreignAmount: true,
      description: true,
    },
  },
} satisfies Prisma.JournalEntrySelect;

type TPeriodEntryRow = Prisma.JournalEntryGetPayload<{ select: typeof PERIOD_ENTRY_SELECT }>;

export const toPeriodEntry = (row: TPeriodEntryRow): IMisaPeriodEntry => {
  const state = toEntryState(row);
  return {
    ...state,
    documentDate: row.documentDate === null ? state.postingDate : fromDateColumn(row.documentDate),
    description: row.description,
    lines: row.lines.map(({ account, partner, debit, credit, foreignAmount, ...line }) => {
      // QT-89 c, FIN-03 QT-13.7: the partner a merged one went into, on MISA as here.
      const kept = partner?.mergedInto ?? partner;
      return {
        ...line,
        accountCode: account.code,
        debit: debit.toNumber(),
        credit: credit.toNumber(),
        partnerId: kept?.id ?? null,
        partnerCode: kept?.code ?? null,
        // A line without a foreign amount is in dong, in whatever currency its entry is (QT-15 g).
        currencyCode: foreignAmount === null ? ACCOUNTING_CURRENCY : row.currencyCode,
      };
    }),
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

/** What a status and a checksum say together: the entry is still the one that was read. */
export const isSameState = (
  a: { status: EJournalEntryStatus; checksum: string | null },
  b: { status: EJournalEntryStatus; checksum: string | null },
): boolean => a.status === b.status && a.checksum === b.checksum;
