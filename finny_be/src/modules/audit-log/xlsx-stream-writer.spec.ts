import { PassThrough } from 'node:stream';
import readXlsxFile from 'read-excel-file/node';
import { XlsxStreamWriter } from './xlsx-stream-writer';

const collect = (stream: PassThrough): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });

const write = async (rows: (string | number)[][]): Promise<Buffer> => {
  const output = new PassThrough();
  const bytes = collect(output);
  const writer = new XlsxStreamWriter(output, 'Nhật ký');
  for (const row of rows) {
    await writer.writeRow(row);
  }
  await writer.finish();
  return bytes;
};

const read = async (bytes: Buffer): Promise<unknown[][]> => {
  const [sheet] = await readXlsxFile(bytes);
  return sheet?.data ?? [];
};

describe('XlsxStreamWriter', () => {
  it('writes texts and numbers that read back as they were', async () => {
    const rows = await read(
      await write([
        ['Thời điểm', 'Số thứ tự'],
        ['06/01/2027 08:05:12', 10245],
      ]),
    );
    expect(rows).toEqual([
      ['Thời điểm', 'Số thứ tự'],
      ['06/01/2027 08:05:12', 10245],
    ]);
  });

  it('keeps markup, quotes, line breaks and emoji as text', async () => {
    const text = '<b>Minh & An</b> "x" \'y\'\ndòng 2 😀';
    const rows = await read(await write([[text]]));
    expect(rows).toEqual([[text]]);
  });

  it('keeps the place of an empty cell and of an empty row', async () => {
    const rows = await read(await write([['a', '', 'c'], [], ['d']]));
    expect(rows[0]).toEqual(['a', null, 'c']);
    expect(rows.at(-1)?.[0]).toBe('d');
    expect(rows).toHaveLength(3);
  });

  it('writes many rows without holding them', async () => {
    const many = Array.from({ length: 3_000 }, (_, index) => [`dòng ${index}`, index]);
    const rows = await read(await write(many));
    expect(rows).toHaveLength(3_000);
    expect(rows[2_999]).toEqual(['dòng 2999', 2999]);
  });

  it('rejects when what it writes to fails', async () => {
    const output = new PassThrough();
    const writer = new XlsxStreamWriter(output, 'Nhật ký');
    output.destroy(new Error('store down'));
    await expect(
      (async () => {
        for (let index = 0; index < 50_000; index += 1) {
          await writer.writeRow(['x'.repeat(200), index]);
        }
        await writer.finish();
      })(),
    ).rejects.toThrow();
  });

  it('rejects, and does not hang, when what it writes to is closed without an error', async () => {
    const output = new PassThrough();
    const writer = new XlsxStreamWriter(output, 'Nhật ký');
    await writer.writeRow(['a']);
    output.destroy();

    await expect(writer.finish()).rejects.toThrow();
  });

  it('lets go of what it writes to when the file is given up', async () => {
    const output = new PassThrough();
    const writer = new XlsxStreamWriter(output, 'Nhật ký');
    await writer.writeRow(['a']);

    await writer.abort();

    expect(output.destroyed).toBe(true);
    await expect(writer.writeRow(['b'])).rejects.toThrow();
  });
});
