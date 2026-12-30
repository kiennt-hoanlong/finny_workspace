import { Prisma } from '@prisma/client';
import { IFileRow, ISidedLine, mirrorFileRows, NO_FILE_ROW } from './journal-file-pairs.rules';

type TTx = Prisma.TransactionClient;

/** A line as it is, or is to be, saved. */
interface IPlacedLine extends ISidedLine {
  /** Of a line saved already. */
  id?: string;
}

const readOriginal = async (
  db: TTx,
  companyId: string,
  journalEntryId: string,
): Promise<(ISidedLine & IFileRow)[]> => {
  const lines = await db.journalEntryLine.findMany({
    where: { journalEntryId, companyId },
    orderBy: { lineNo: 'asc' },
    select: { debit: true, entryImportId: true, entryImportRow: true },
  });
  return lines.map(({ debit, ...row }) => ({ ...row, isDebit: debit.greaterThan(0) }));
};

/**
 * The row of a file each line of an entry came from (UC 4.17), the lines in the order of their
 * numbers. It is kept with a saved line, in the books and in their MISA version, but not with one of
 * a reversal, which goes by the line it turns around.
 */
export const readFileRows = async (
  db: TTx,
  companyId: string,
  lines: readonly IPlacedLine[],
): Promise<IFileRow[]> => {
  const ids = lines.flatMap(({ id }) => id ?? []);
  if (ids.length === 0) {
    return lines.map(() => NO_FILE_ROW);
  }
  const where = { id: { in: ids }, companyId };
  const isFromFile = { entryImportRow: { not: null } };
  const inBooks = await db.journalEntryLine.findMany({
    where: { ...where, OR: [isFromFile, { journalEntry: { reversesEntryId: { not: null } } }] },
    select: {
      id: true,
      entryImportId: true,
      entryImportRow: true,
      journalEntry: { select: { reversesEntryId: true } },
    },
  });
  const originalId = inBooks[0]?.journalEntry.reversesEntryId ?? null;
  if (originalId !== null) {
    return mirrorFileRows(lines, await readOriginal(db, companyId, originalId));
  }
  const inMisaVersion =
    inBooks.length > 0
      ? []
      : await db.misaVersionLine.findMany({
          where: { ...where, ...isFromFile },
          select: { id: true, entryImportRow: true },
        });
  const rowOf = new Map<string, IFileRow>([
    ...inBooks.map(({ id, entryImportId, entryImportRow }): [string, IFileRow] => [
      id,
      { entryImportId, entryImportRow },
    ]),
    // Of which file, that version does not say.
    ...inMisaVersion.map(({ id, entryImportRow }): [string, IFileRow] => [
      id,
      { ...NO_FILE_ROW, entryImportRow },
    ]),
  ]);
  return lines.map(({ id }) => rowOf.get(id ?? '') ?? NO_FILE_ROW);
};

/** Saved lines, in the order of their numbers, each with the row of a file it goes by. */
export const withFileRows = async <TLine extends { id: string; debit: Prisma.Decimal }>(
  db: TTx,
  companyId: string,
  lines: readonly TLine[],
): Promise<(TLine & IFileRow)[]> => {
  const rows = await readFileRows(
    db,
    companyId,
    lines.map(({ id, debit }) => ({ id, isDebit: debit.greaterThan(0) })),
  );
  return lines.map((line, index) => ({ ...line, ...(rows[index] ?? NO_FILE_ROW) }));
};
