import type { IPairableLine } from './journal-pairs.rules';

/** A line of an entry, with the row of a file of the old books it was made from. */
export interface IFilePairLine extends IPairableLine {
  /** The import of that row; `null` for a line typed in Finny, and once the import is deleted. */
  entryImportId: string | null;
  entryImportRow: number | null;
}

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
 * says which one it answers. The file does: each of its rows was one debit against one credit, on
 * MISA already. Told so, the export gives MISA the rows it had, each at its own rate; left to work
 * them out, it would cut every debit over all the credits.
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
