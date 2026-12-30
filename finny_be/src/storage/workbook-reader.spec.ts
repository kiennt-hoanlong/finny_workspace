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

const FIRST_ROW = '<row r="1"><c r="A1"><v>1</v></c></row>';

const FIRST_CELL = {
  refusal: null,
  sheets: [{ name: 'Sheet1', filledRowCount: 1, rows: [[1]] }],
};

const LAST_CELL_WORKBOOK = composeRawWorkbook(
  `${FIRST_ROW}<row r="1048576"><c r="XFD1048576"><v>1</v></c></row>`,
);

const SHEET_PART = 'xl/worksheets/sheet1.xml';

/** What stands before its sheet says that a few bytes inflate to 200 MB. */
const composeLyingWorkbook = (): Buffer => {
  const bytes = composeRawWorkbook(FIRST_ROW);
  // The size, before the two lengths that come before the name.
  bytes.writeUInt32LE(200 * MB, bytes.indexOf(SHEET_PART) - 8);
  return bytes;
};

/** The first bytes of its sheet are of no packing. */
const composeBrokenWorkbook = (): Buffer => {
  const bytes = composeRawWorkbook(FIRST_ROW);
  const sheetAt = bytes.indexOf(SHEET_PART) + SHEET_PART.length;
  return bytes.fill(0xff, sheetAt, sheetAt + 8);
};

/** Its table has the last part 100 times: a megabyte of file is 100 to take out. */
const composeRepeatingWorkbook = (): Buffer => {
  const bytes = composeRawWorkbook(FIRST_ROW + ' '.repeat(MB), { isStored: true });
  const endAt = bytes.length - 22;
  const lastEntry = bytes.subarray(bytes.lastIndexOf(SHEET_PART) - 46, endAt);
  const end = bytes.subarray(endAt);
  end.writeUInt16LE(end.readUInt16LE(10) + 99, 10);
  const others = Array.from({ length: 99 }, () => lastEntry);
  return Buffer.concat([bytes.subarray(0, endAt), ...others, end]);
};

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

  it.each([
    ['Excel', ''],
    ['a program that puts a prefix before each name', 'x:'],
  ])(
    'tells a broken cell from an empty one in a file of %s',
    async (_name, prefix) => {
      const cells: [attributes: string, content: string][] = [
        // A lookup that found nothing, and an error pasted as a value.
        ['t="e"', '<f>VLOOKUP(A9,B:C,2,0)</f><v>#N/A</v>'],
        ['s="0" t="e"', '<v>#DIV/0!</v>'],
        // Formulas saved without what they come to.
        ['', '<f>1+1</f><v></v>'],
        ['', '<f>1+1</f><v/>'],
        ['t="str"', '<f>A9&amp;B9</f>'],
        // Sound ones: one that comes to an empty text, a number, a text, and no formula at all.
        ['t="str"', '<f>IF(A9="","",A9)</f><v></v>'],
        ['', '<f>1+1</f><v>2</v>'],
        ['t="str"', '<f>B9</f><v>Phiếu chi</v>'],
        ['t="inlineStr"', '<is><t>Phiếu thu</t></is>'],
      ];
      const row = cells.map(
        ([attributes, content], index) =>
          `<c r="${String.fromCharCode(65 + index)}1" ${attributes}>${content}</c>`,
      );
      const rows = `<row r="1">${row.join('')}</row><row r="2"><c r="A2" t="e"><v>#REF!</v></c></row>`;
      const bytes = composeRawWorkbook(rows.replaceAll(/<(\/?)/g, `<$1${prefix}`));

      const { sheets } = await readWorkbook(bytes, LIMITS);

      expect(sheets).toMatchObject([
        {
          filledRowCount: 2,
          rows: [
            [
              { error: '#N/A' },
              { error: '#DIV/0!' },
              ...[{ error: '' }, { error: '' }, { error: '' }],
              null,
              2,
              'Phiếu chi',
              'Phiếu thu',
            ],
            [{ error: '#REF!' }, ...Array.from({ length: 8 }, () => null)],
          ],
        },
      ]);
    },
    SLOW_TEST_MS,
  );

  it(
    'reads a day written out as one of UTC, wherever the server stands, and leaves out what no text may hold',
    async () => {
      const bytes = composeRawWorkbook(
        '<row r="1"><c r="A1" t="d"><v>2025-07-05T00:00:00</v></c>' +
          '<c r="B1" t="inlineStr"><is><t>PC_x0000_00001</t></is></c>' +
          '<c r="C1" t="inlineStr"><is><t>_x0000_</t></is></c></row>',
      );

      const { sheets } = await readWorkbook(bytes, LIMITS);

      expect(sheets?.[0]?.rows).toEqual([[new Date(Date.UTC(2025, 6, 5)), 'PC00001', null]]);
    },
    SLOW_TEST_MS,
  );

  it(
    'reads a sheet that is a chart as one with nothing in it',
    async () => {
      const bytes = composeRawWorkbook(FIRST_ROW, { hasChartSheet: true });

      expect(await readWorkbook(bytes, LIMITS)).toEqual({
        refusal: null,
        sheets: [...FIRST_CELL.sheets, { name: 'Biểu đồ', filledRowCount: 0, rows: [] }],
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
        expect.objectContaining({ env: { TZ: 'UTC' } }),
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

  // The table of each says rightly what is in it, and the library left to itself reads none.
  it.each([
    [
      'with bytes after its end',
      Buffer.concat([composeRawWorkbook(FIRST_ROW), Buffer.from('\r\n')]),
    ],
    ['with a sheet said to be far larger than it is', composeLyingWorkbook()],
    [
      'of Excel on the web, which numbers it',
      composeRawWorkbook(FIRST_ROW, { workbookName: 'workbook22' }),
    ],
    [
      'of Apache POI, which tells the size of a part after it',
      composeRawWorkbook(FIRST_ROW, { isStreamed: true }),
    ],
  ])(
    'reads a workbook %s',
    async (_name, bytes) => {
      expect(await readWorkbook(bytes, LIMITS)).toEqual(FIRST_CELL);
    },
    SLOW_TEST_MS,
  );

  it.each([
    ['nothing', Buffer.alloc(0)],
    ['a PDF', Buffer.from('%PDF-1.7\nstartxref\n0\n%%EOF')],
    ['text', Buffer.from('Ngày chứng từ,Số tiền\n10/07/2025,20000000\n')],
    ['a workbook cut short', SWELLING_WORKBOOK.subarray(0, 600)],
    ['a workbook with a broken sheet', composeBrokenWorkbook()],
    ['an archive of something else', composeRawWorkbook('', { workbookName: 'document' })],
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

  it.each([
    ['with a cell far away', SWELLING_WORKBOOK],
    ['with a cell in the last place of all', LAST_CELL_WORKBOOK],
  ])(
    'stops one %s without the process that asked, whose work goes on',
    async (_name, bytes) => {
      let longest = 0;
      let last = Date.now();
      const ticking = setInterval(() => {
        longest = Math.max(longest, Date.now() - last);
        last = Date.now();
      }, 10);

      const reading = await readWorkbook(bytes, {
        ...LIMITS,
        timeoutMs: 2_000,
        memoryLimitBytes: 64 * MB,
      });

      clearInterval(ticking);
      expect(reading).toEqual({ sheets: null, refusal: 'TOO_HEAVY' });
      expect(longest).toBeLessThan(2_000);
    },
    SLOW_TEST_MS,
  );

  it.each([
    ['inflates past it', composeRawWorkbook(FIRST_ROW + ' '.repeat(17 * MB))],
    ['has one part many times over', composeRepeatingWorkbook()],
  ])(
    'stops one within the memory it may take when it %s',
    async (_name, bytes) => {
      expect(bytes.length).toBeLessThan(2 * MB);

      expect(await readWorkbook(bytes, { ...LIMITS, memoryLimitBytes: 64 * MB })).toEqual({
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

    await expect(readWorkbook(composeRawWorkbook(FIRST_ROW), LIMITS)).rejects.toThrow(
      'without an answer',
    );
  });
});
