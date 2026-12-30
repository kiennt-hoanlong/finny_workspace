import { fork } from 'node:child_process';
import {
  composeRawWorkbook,
  composeWorkbook,
  SWELLING_WORKBOOK,
} from '../../test/support/workbooks';
import { readWorkbook } from './workbook-reader';

jest.mock('node:child_process', () => {
  const actual = jest.requireActual<typeof import('node:child_process')>('node:child_process');
  return { ...actual, fork: jest.fn(actual.fork) };
});

const MB = 1024 * 1024;
const LIMITS = { maxFilledRows: 100 };

/** Starting a process takes longer than anything else here, on a busy machine above all. */
const SLOW_TEST_MS = 60_000;

const text = (value: string) => ({ value, type: String });

describe('readWorkbook', () => {
  it(
    'reads the cells of each sheet as text, numbers and days, by the rows of Excel',
    async () => {
      const day = new Date(Date.UTC(2025, 6, 10));
      const bytes = await composeWorkbook([
        [text('Ngày chứng từ'), text('Số tiền')],
        [{ value: day, type: Date, format: 'dd/mm/yyyy' }, null],
        [null, null],
        [text('  12/07/2025 '), { value: 20_000_000, type: Number }],
      ]);

      expect(await readWorkbook(bytes, LIMITS)).toEqual({
        refusal: null,
        sheets: [
          {
            name: 'Sheet1',
            filledRowCount: 3,
            rows: [
              ['Ngày chứng từ', 'Số tiền'],
              [day, null],
              expect.not.arrayContaining([expect.anything()]),
              ['12/07/2025', 20_000_000],
            ],
          },
        ],
      });
    },
    SLOW_TEST_MS,
  );

  it(
    'gives the reader none of the settings of the process, its keys above all',
    async () => {
      await readWorkbook(await composeWorkbook([[text('A')]]), LIMITS);

      expect(fork).toHaveBeenLastCalledWith(
        expect.any(String),
        [],
        expect.objectContaining({ env: {} }),
      );
    },
    SLOW_TEST_MS,
  );

  it(
    'only counts the rows of a sheet with more of them than asked for',
    async () => {
      const rows = Array.from({ length: 101 }, (_row, index) => [text(`PC${index}`)]);
      const longer = await composeWorkbook(rows);
      const justFits = await composeWorkbook(rows.slice(1));

      const [over, atLimit] = [
        await readWorkbook(longer, LIMITS),
        await readWorkbook(justFits, LIMITS),
      ];

      expect(over.sheets).toEqual([{ name: 'Sheet1', filledRowCount: 101, rows: null }]);
      expect(atLimit.sheets?.[0]?.rows).toHaveLength(100);
    },
    SLOW_TEST_MS,
  );

  it.each([
    ['nothing', Buffer.alloc(0)],
    ['a PDF', Buffer.from('%PDF-1.7\nstartxref\n0\n%%EOF')],
    ['text', Buffer.from('Ngày chứng từ,Số tiền\n10/07/2025,20000000\n')],
    ['a workbook cut short', SWELLING_WORKBOOK.subarray(0, 600)],
  ])(
    'refuses %s',
    async (_name, bytes) => {
      expect(await readWorkbook(bytes, LIMITS)).toEqual({ sheets: null, refusal: 'UNREADABLE' });
    },
    SLOW_TEST_MS,
  );

  it(
    'takes a file whose far cells have a look and nothing in them',
    async () => {
      const styled = composeRawWorkbook(
        '<row r="1"><c r="A1"><v>1</v></c><c r="XFD1" s="0"/></row>' +
          '<row r="20000"><c r="XFD20000" s="0"/></row>',
      );

      const { sheets } = await readWorkbook(styled, LIMITS);

      expect(sheets).toEqual([{ name: 'Sheet1', filledRowCount: 1, rows: [[1]] }]);
    },
    SLOW_TEST_MS,
  );

  it(
    'stops one made to swell without the process that asked, whose work goes on',
    async () => {
      let longest = 0;
      let last = Date.now();
      const ticking = setInterval(() => {
        longest = Math.max(longest, Date.now() - last);
        last = Date.now();
      }, 10);

      const reading = await readWorkbook(SWELLING_WORKBOOK, {
        ...LIMITS,
        memoryLimitBytes: 64 * MB,
      });

      clearInterval(ticking);
      expect(reading).toEqual({ sheets: null, refusal: 'TOO_HEAVY' });
      expect(longest).toBeLessThan(2_000);
    },
    SLOW_TEST_MS,
  );

  it(
    'stops one that inflates past the memory it may take',
    async () => {
      const inflating = composeRawWorkbook(
        `<row r="1"><c r="A1"><v>1</v></c></row>${' '.repeat(200 * MB)}`,
      );
      expect(inflating.length).toBeLessThan(MB);

      expect(await readWorkbook(inflating, { ...LIMITS, memoryLimitBytes: 64 * MB })).toEqual({
        sheets: null,
        refusal: 'TOO_HEAVY',
      });
    },
    SLOW_TEST_MS,
  );

  it(
    'stops one that takes too long, and reads the next',
    async () => {
      const bytes = await composeWorkbook([[text('A')]]);

      const [late, next] = await Promise.all([
        readWorkbook(bytes, { ...LIMITS, timeoutMs: 1 }),
        readWorkbook(bytes, LIMITS),
      ]);

      expect([late.refusal, next.refusal]).toEqual(['TOO_HEAVY', null]);
    },
    SLOW_TEST_MS,
  );

  it('says that the reader is broken, not the file, when it ends by itself', async () => {
    const actual = jest.requireActual<typeof import('node:child_process')>('node:child_process');
    jest
      .mocked(fork)
      .mockImplementationOnce((_path, _args, options) =>
        actual.fork('/no/such/reader.js', [], options),
      );

    await expect(readWorkbook(Buffer.alloc(0), LIMITS)).rejects.toThrow('without an answer');
  });
});
