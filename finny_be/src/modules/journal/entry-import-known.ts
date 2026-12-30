import { EJournalEntryKind, EJournalEntryOrigin, EJournalEntryStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IEntryImportKnownEntry, TEntryImportKnownEntries } from './entry-import-duplicate.rules';
import { PAYABLE_TO_EMPLOYEES } from './journal-payroll.rules';
import { PAYROLL_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';

type TTx = Prisma.TransactionClient;

const KNOWN_SELECT = {
  id: true,
  entryNumber: true,
  documentNumber: true,
  documentTypeId: true,
  documentDate: true,
  postingDate: true,
  currencyCode: true,
  totalAmount: true,
  entryImport: { select: { storedFile: { select: { fileName: true } } } },
  _count: { select: { lines: true } },
} as const satisfies Prisma.JournalEntrySelect;

type TKnownRow = Prisma.JournalEntryGetPayload<{ select: typeof KNOWN_SELECT }>;

/** The lines about pay (QT-59 d), as `isPayrollLine` has them for entries not of a payroll import. */
export const PAYROLL_LINE_WHERE = {
  OR: [
    { account: { code: { startsWith: PAYABLE_TO_EMPLOYEES } } },
    { expenseItem: { code: PAYROLL_EXPENSE_ITEM_CODE } },
  ],
} satisfies Prisma.JournalEntryLineWhereInput;

/** The entries with a line about pay. */
export const findPayrollIds = async (db: TTx, ids: readonly string[]): Promise<Set<string>> => {
  const lines = await db.journalEntryLine.findMany({
    where: { journalEntryId: { in: [...ids] }, ...PAYROLL_LINE_WHERE },
    distinct: ['journalEntryId'],
    select: { journalEntryId: true },
  });
  return new Set(lines.map(({ journalEntryId }) => journalEntryId));
};

/** The lines about pay of these entries. */
export const findPayrollLineIds = async (
  db: TTx,
  entryIds: readonly string[],
): Promise<Set<string>> => {
  const lines = await db.journalEntryLine.findMany({
    where: { journalEntryId: { in: [...entryIds] }, ...PAYROLL_LINE_WHERE },
    select: { id: true },
  });
  return new Set(lines.map(({ id }) => id));
};

const toKnownEntry = (row: TKnownRow, isAmountHidden: boolean): IEntryImportKnownEntry | null =>
  row.documentTypeId === null || row.documentDate === null
    ? null
    : {
        id: row.id,
        entryNumber: row.entryNumber,
        voucherTypeId: row.documentTypeId,
        documentDate: fromDateColumn(row.documentDate),
        postingDate: fromDateColumn(row.postingDate),
        currencyCode: row.currencyCode,
        lineCount: row._count.lines,
        totalAmount: isAmountHidden ? null : Number(row.totalAmount),
        importFileName: row.entryImport?.storedFile.fileName ?? null,
      };

/**
 * 2k: the entries of the company with one of the numbers of a file: those in the books, and the
 * drafts rows may be added to, which one of another module or of a reversal is not. `seesPay`:
 * whether the caller may be told the total of a draft about pay.
 */
export const findKnownEntries = async (
  db: TTx,
  companyId: string,
  documentNumbers: readonly string[],
  { seesPay }: { seesPay: boolean },
): Promise<TEntryImportKnownEntries> => {
  const rows = await db.journalEntry.findMany({
    where: {
      companyId,
      documentNumber: { in: [...documentNumbers] },
      OR: [
        { status: EJournalEntryStatus.Posted },
        {
          status: EJournalEntryStatus.Draft,
          kind: EJournalEntryKind.Normal,
          origin: { in: [EJournalEntryOrigin.Manual, EJournalEntryOrigin.EntryImport] },
        },
      ],
    },
    orderBy: [{ entryNumber: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    select: KNOWN_SELECT,
  });
  const drafts = rows.filter(({ entryNumber }) => entryNumber === null);
  const hiddenIds = seesPay
    ? new Set<string>()
    : await findPayrollIds(
        db,
        drafts.map(({ id }) => id),
      );
  const known = new Map<string, IEntryImportKnownEntry[]>();
  for (const row of rows) {
    const entry = toKnownEntry(row, hiddenIds.has(row.id));
    if (entry === null || row.documentNumber === null) continue;
    known.set(row.documentNumber, [...(known.get(row.documentNumber) ?? []), entry]);
  }
  return known;
};

/** The entries that took rows of an import: typed by hand, or of another import. */
export const ENTRIES_WITH_ROWS_OF = (entryImportId: string) =>
  ({
    lines: { some: { entryImportId } },
    // `not` alone leaves out the entries of no import.
    OR: [{ entryImportId: null }, { entryImportId: { not: entryImportId } }],
  }) satisfies Prisma.JournalEntryWhereInput;
