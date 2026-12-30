import type { IPairableLine } from './journal-pairs.rules';

/** The row of a file of the old books a line was made from (UC 4.17). */
export interface IFileRow {
  /** The import of that row; `null` for a line typed in Finny, and once the import is deleted. */
  entryImportId: string | null;
  entryImportRow: number | null;
}

/** Of a line typed in Finny, and of one nobody can tell the row of. */
export const NO_FILE_ROW: IFileRow = { entryImportId: null, entryImportRow: null };

export interface IFilePairLine extends IPairableLine, IFileRow {}

/** One debit against one credit of the same dong. */
const isPair = (lines: readonly IFilePairLine[]): boolean => {
  const [debit, credit] = [
    lines.find((line) => line.debit > 0),
    lines.find((line) => line.credit > 0),
  ];
  return lines.length === 2 && debit !== undefined && debit.debit === credit?.credit;
};

/**
 * An entry in a foreign currency made from a file (UC 4.17) opens line by line, so none of its lines
 * says which one it answers. The file does: "mỗi dòng của tệp sinh một cặp Nợ, Có". Left to work them
 * out, the books would cut every debit over all the credits: a principal and its interest paid in
 * dollars would come under one indicator, each against both accounts, and MISA would not get the rows
 * it had, each at its own rate.
 *
 * A row counts as long as its two lines still answer each other. The other lines, those typed or
 * changed in Finny, are left without a number: together they balance, and are worked out as before.
 */
export const pairLinesOfFile = <TLine extends IFilePairLine>(
  lines: readonly TLine[],
): (number | null)[] => {
  const rows = new Map<string, TLine[]>();
  lines.forEach((line) => {
    const { pairNo, entryImportId, entryImportRow } = line;
    if (pairNo !== null || entryImportRow === null) return;
    const key = `${entryImportId ?? ''}:${entryImportRow}`;
    rows.set(key, [...(rows.get(key) ?? []), line]);
  });
  const lastPairNo = lines.reduce((last, { pairNo }) => Math.max(last, pairNo ?? 0), 0);
  const pairNoOf = new Map(
    [...rows.values()]
      .filter(isPair)
      .flatMap((pair, index) => pair.map((line) => [line, lastPairNo + index + 1] as const)),
  );
  return lines.map((line) => pairNoOf.get(line) ?? line.pairNo);
};

/** The lines as the books split them (`splitIntoPairs`): each with the number of its pair, if any. */
export const withFilePairs = <TLine extends IFilePairLine>(lines: readonly TLine[]): TLine[] => {
  const pairNos = pairLinesOfFile(lines);
  return lines.map((line, index) => ({ ...line, pairNo: pairNos[index] ?? null }));
};

/** A line by the side it stands on. */
export interface ISidedLine {
  isDebit: boolean;
}

/**
 * The rows the lines of a reversal go by: each turns around the line of its number (QT-21), and
 * answers the one that line answers. Once a line was added to the reversal or taken out of it, the
 * numbers no longer say which is which, and its lines are split as typed ones.
 */
export const mirrorFileRows = (
  lines: readonly ISidedLine[],
  original: readonly (ISidedLine & IFileRow)[],
): IFileRow[] => {
  const isWhole =
    lines.length === original.length &&
    original.every(({ isDebit }, index) => lines[index]?.isDebit === !isDebit);
  return isWhole
    ? original.map(({ entryImportId, entryImportRow }) => ({ entryImportId, entryImportRow }))
    : lines.map(() => NO_FILE_ROW);
};
