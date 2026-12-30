import { Prisma } from '@prisma/client';
import { LEDGER_LINE_COLUMNS, LEDGER_LINE_SELECT, TLedgerLineRow } from './account-ledger.view';
import { PAY_ORIGIN_SELECT } from './journal-payroll.rules';
import { MISA_MARKS_SELECT, requireMisaParts } from './misa-version-content';
import { composeMisaStanding, readMisaMarks } from './misa-version.rules';

/** What a line shows of the original of its entry, whatever was edited in the MISA version. */
const ORIGINAL_SELECT = {
  id: true,
  ...PAY_ORIGIN_SELECT,
  entryNumber: true,
  entryNumberSeq: true,
  status: true,
  revisionCount: true,
  needsMisaReexport: true,
} satisfies Prisma.JournalEntrySelect;

/** A line of an entry that follows its original in the MISA version. */
export const MISA_FOLLOWED_LINE_SELECT = {
  ...LEDGER_LINE_SELECT,
  journalEntry: {
    select: {
      ...LEDGER_LINE_SELECT.journalEntry.select,
      ...ORIGINAL_SELECT,
      misaVersion: { select: MISA_MARKS_SELECT },
    },
  },
} satisfies Prisma.JournalEntryLineSelect;

/** A line of an entry that was edited there. */
export const MISA_EDITED_LINE_SELECT = {
  ...LEDGER_LINE_COLUMNS,
  misaEntry: {
    select: {
      ...MISA_MARKS_SELECT,
      postingDate: true,
      documentNumber: true,
      description: true,
      currencyCode: true,
      journalEntry: { select: ORIGINAL_SELECT },
    },
  },
} satisfies Prisma.MisaVersionLineSelect;

/** A line of the MISA version, with what puts it in its place among the others. */
export type TMisaLedgerLineRow = TLedgerLineRow & {
  journalEntry: { entryNumberSeq: number | null };
};

export const toFollowedLineRow = (
  row: Prisma.JournalEntryLineGetPayload<{ select: typeof MISA_FOLLOWED_LINE_SELECT }>,
): TMisaLedgerLineRow => {
  const { journalEntry } = row;
  return {
    ...row,
    misa: composeMisaStanding(readMisaMarks(journalEntry, journalEntry.misaVersion)),
  };
};

/** As if its entry were in the books with the content it was given in the MISA version. */
export const toEditedLineRow = ({
  misaEntry,
  ...line
}: Prisma.MisaVersionLineGetPayload<{
  select: typeof MISA_EDITED_LINE_SELECT;
}>): TMisaLedgerLineRow => {
  const { journalEntry: original, documentNumber, description, currencyCode } = misaEntry;
  const { postingDate, ...header } = requireMisaParts({
    postingDate: misaEntry.postingDate,
    documentNumber,
    description,
    currencyCode,
  });
  return {
    ...line,
    postingDate,
    journalEntry: { ...original, ...header },
    misa: composeMisaStanding(readMisaMarks(original, misaEntry)),
  };
};

/** QT-38: by posting date, entry number and line number. */
export const inBookOrder = (a: TMisaLedgerLineRow, b: TMisaLedgerLineRow): number =>
  a.postingDate.getTime() - b.postingDate.getTime() ||
  (a.journalEntry.entryNumberSeq ?? 0) - (b.journalEntry.entryNumberSeq ?? 0) ||
  a.lineNo - b.lineNo;
