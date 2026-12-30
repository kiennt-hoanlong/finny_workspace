/**
 * How many rows are read at once with what hangs on them. A line belongs to its entry by two columns,
 * and Postgres takes a list of such pairs apart one inside the other: those of some 5,000 entries are
 * too deep for it ("stack depth limit exceeded"), and it is slow well before that.
 */
export const READ_BATCH_SIZE = 1_000;

/** The rows of a list of ids of any length, a batch after the other, in the order of the batches. */
export const readInBatches = async <TRow>(
  ids: readonly string[],
  read: (batch: string[]) => Promise<TRow[]>,
): Promise<TRow[]> => {
  const rows: TRow[] = [];
  for (let from = 0; from < ids.length; from += READ_BATCH_SIZE) {
    rows.push(...(await read(ids.slice(from, from + READ_BATCH_SIZE))));
  }
  return rows;
};
