import { inBatches, READ_BATCH_SIZE, readInBatches } from './in-batches';

const idsOf = (count: number) => Array.from({ length: count }, (_id, index) => `id-${index}`);

describe('inBatches', () => {
  it('goes to the next batch once the work on the one before is over', async () => {
    const steps: string[] = [];

    await inBatches(idsOf(READ_BATCH_SIZE + 1), async (batch) => {
      steps.push(`${batch.length} begun`);
      await Promise.resolve();
      steps.push(`${batch.length} over`);
    });

    expect(steps).toEqual([
      `${READ_BATCH_SIZE} begun`,
      `${READ_BATCH_SIZE} over`,
      '1 begun',
      '1 over',
    ]);
  });
});

describe('readInBatches', () => {
  it('reads a long list a batch after the other, and keeps the order', async () => {
    const ids = idsOf(READ_BATCH_SIZE * 2 + 1);
    const sizes: number[] = [];

    const rows = await readInBatches(ids, (batch) => {
      sizes.push(batch.length);
      return Promise.resolve(batch.map((id) => ({ id })));
    });

    expect(sizes).toEqual([READ_BATCH_SIZE, READ_BATCH_SIZE, 1]);
    expect(rows.map(({ id }) => id)).toEqual(ids);
  });

  it('asks for nothing when there is no id', async () => {
    const read = jest.fn();

    expect(await readInBatches([], read)).toEqual([]);
    expect(read).not.toHaveBeenCalled();
  });
});
