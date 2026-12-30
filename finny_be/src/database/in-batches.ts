/**
 * How many rows are read at once with what hangs on them. A line belongs to its entry by three
 * columns, and Postgres takes a list of such keys apart one inside the other: those of some 5,000
 * entries are too deep for it ("stack depth limit exceeded"), and it is slow well before that.
 */
export const READ_BATCH_SIZE = 1_000;

/** Work on a list of any length, a batch after the other: what one read is let go before the next. */
export const inBatches = async <TItem>(
  items: readonly TItem[],
  work: (batch: TItem[]) => Promise<void>,
): Promise<void> => {
  for (let from = 0; from < items.length; from += READ_BATCH_SIZE) {
    await work(items.slice(from, from + READ_BATCH_SIZE));
  }
};

/**
 * What `read` gives of a list of ids of any length, in the order of the batches. That of every batch
 * is kept: where less than the rows is needed, `read` gives that instead.
 */
export const readInBatches = async <TRow>(
  ids: readonly string[],
  read: (batch: string[]) => Promise<TRow[]>,
): Promise<TRow[]> => {
  const rows: TRow[] = [];
  await inBatches(ids, async (batch) => {
    rows.push(...(await read(batch)));
  });
  return rows;
};
