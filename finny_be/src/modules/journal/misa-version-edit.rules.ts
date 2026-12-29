import { Prisma } from '@prisma/client';

/** What `putPairsInOrder` reads of a line. */
interface IPlacedLine {
  lineNo: number;
  pairNo: number | null;
  debit: Prisma.Decimal;
}

/**
 * The lines of an entry typed as "Cặp Nợ Có" in the places the form gives them: the pairs numbered
 * from 1, the debit of each before its credit. Those of a reversal are the other way around: they
 * keep the places of the lines they turn around.
 */
export const putPairsInOrder = <TLine extends IPlacedLine>(lines: readonly TLine[]): TLine[] => {
  const pairs = new Map<number | null, TLine[]>();
  lines.forEach((line) => {
    pairs.set(line.pairNo, [...(pairs.get(line.pairNo) ?? []), line]);
  });
  return [...pairs.values()]
    .flatMap((pair, index) =>
      pair
        .sort((a, b) => b.debit.comparedTo(a.debit))
        .map((line) => ({ ...line, pairNo: index + 1 })),
    )
    .map((line, index) => ({ ...line, lineNo: index + 1 }));
};

/** A line as far as its due date goes, as `YYYY-MM-DD`. One the form added has no id. */
interface IDueLine {
  id?: string;
  lineNo: number;
  dueDate: string | null;
}

/** The entry as it was before the edit. */
interface ISavedDueDates {
  documentDate: string | null;
  lines: readonly Pick<IDueLine, 'id' | 'dueDate'>[];
}

/**
 * The numbers of the lines that were due before the document date already, and whose due date is
 * not changed. So is a reversal: it has the day it was made and the due dates of the entry it turns
 * around.
 */
export const findKeptEarlyDueLines = (
  lines: readonly IDueLine[],
  { documentDate, lines: savedLines }: ISavedDueDates,
): ReadonlySet<number> => {
  const early = new Map(
    savedLines
      .filter(({ dueDate }) => dueDate !== null && documentDate !== null && dueDate < documentDate)
      .map(({ id, dueDate }) => [id, dueDate]),
  );
  return new Set(
    lines
      .filter(({ id, dueDate }) => dueDate !== null && early.get(id) === dueDate)
      .map(({ lineNo }) => lineNo),
  );
};
