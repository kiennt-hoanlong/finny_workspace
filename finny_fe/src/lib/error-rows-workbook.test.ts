import { buildErrorRowsWorkbook, getErrorFileName } from './error-rows-workbook';
import { headerCell, textCell } from './workbook';

type TColumn = 'code' | 'amount' | 'note';

const columns = [
  { key: 'code', header: 'Mã nhân viên' },
  { key: 'amount', header: 'Lương', width: 24, isAmount: true },
  { key: 'note', header: 'Phòng ban' },
] as const satisfies { key: TColumn; header: string; width?: number; isAmount?: boolean }[];

const build = (rows: Parameters<typeof buildErrorRowsWorkbook<TColumn>>[0]['rows']) => {
  const [sheet, ...others] = buildErrorRowsWorkbook<TColumn>({
    sheetName: 'Dòng lỗi',
    columns,
    errorHeader: 'Lỗi',
    rows,
  });
  expect(others).toEqual([]);
  return sheet;
};

const toErrorCell = (value: string) => ({ value, type: String, wrap: true });

/** No amount typed in it yet, and the format of one. */
const emptyAmountCell = { type: Number, format: '#,##0' };

describe('buildErrorRowsWorkbook', () => {
  it('writes the columns of the template, then what is wrong with the row, a line each', () => {
    const errors = ['Dòng 2 của tệp: thiếu tháng', 'Dòng 2 của tệp: tài khoản 642 hỏng'];

    const sheet = build([{ cells: { code: 'NV012', amount: 10_000_000, note: 'KT' }, errors }]);

    expect(sheet).toMatchObject({
      sheet: 'Dòng lỗi',
      stickyRowsCount: 1,
      columns: [{ width: 18 }, { width: 24 }, { width: 18 }, { width: 80 }],
    });
    expect(sheet?.data).toEqual([
      ['Mã nhân viên', 'Lương', 'Phòng ban', 'Lỗi'].map(headerCell),
      [
        textCell('NV012'),
        { value: 10_000_000, type: Number, format: '#,##0' },
        textCell('KT'),
        toErrorCell(errors.join('\n')),
      ],
    ]);
  });

  it('keeps each cell what it was in the file: a code of digits, a tick, an empty one', () => {
    const cells = { code: '0012', amount: true, note: null };

    const sheet = build([{ cells, errors: [] }]);

    expect(sheet?.data).toEqual([
      expect.anything(),
      [textCell('0012'), { value: true, type: Boolean }, textCell(null), toErrorCell('')],
    ]);
  });

  it('leaves the cell empty of a column the row does not have, and runs no formula', () => {
    const sheet = build([{ cells: { code: '=1+1' }, errors: ['Sai mã'] }]);

    expect(sheet?.data).toEqual([
      expect.anything(),
      [textCell("'=1+1"), emptyAmountCell, textCell(), toErrorCell('Sai mã')],
    ]);
  });

  it.each([
    ['whole dong', 1_234_567, { value: 1_234_567, type: Number, format: '#,##0' }],
    [
      'the part of a dong it was left out for',
      1_234_567.36,
      { value: 1_234_567.36, type: Number, format: '#,##0.######' },
    ],
    [
      'no part of a dong that a formula left behind',
      1_600_000.000_000_1,
      { value: 1_600_000.000_000_1, type: Number, format: '#,##0' },
    ],
    // Under the "Text" format Excel would keep what is typed over it as a text.
    [
      'a text as one, out of the "Text" format',
      '10,000,000',
      { value: '10,000,000', type: String },
    ],
    ['a text that looks like a formula, not run', '-5.000', { value: "'-5.000", type: String }],
    ['an empty cell ready for an amount', null, emptyAmountCell],
    ['an empty text the same way', '', emptyAmountCell],
  ])('gives a column of amounts %s', (_case, amount, cell) => {
    const sheet = build([{ cells: { amount }, errors: [] }]);

    expect(sheet?.data?.[1]?.[1]).toEqual(cell);
  });

  it('shows the digits of a code that Excel holds as a number as they are', () => {
    const sheet = build([{ cells: { code: 1001, note: 6421 }, errors: [] }]);

    expect(sheet?.data?.[1]).toEqual([
      { value: 1001, type: Number },
      emptyAmountCell,
      { value: 6421, type: Number },
      toErrorCell(''),
    ]);
  });
});

describe('getErrorFileName', () => {
  it.each([
    ['bang-luong-07-2025.xlsx', 'Dong-loi-bang-luong-07-2025.xlsx'],
    ['Lương T7.XLSX', 'Dong-loi-Lương T7.xlsx'],
  ])('names the file of the rows left out of %s', (fileName, expected) => {
    expect(getErrorFileName(fileName)).toBe(expected);
  });
});
