import { READ_BATCH_SIZE, readInBatches } from './in-batches';

describe('readInBatches', () => {
  const idsOf = (count: number) => Array.from({ length: count }, (_id, index) => `id-${index}`);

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
