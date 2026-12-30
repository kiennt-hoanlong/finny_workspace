import { buildErrorRowsWorkbook, getErrorFileName } from './error-rows-workbook';
import { headerCell, textCell } from './workbook';

type TColumn = 'code' | 'amount' | 'note';

const columns = [
  { key: 'code', header: 'Mã nhân viên' },
  { key: 'amount', header: 'Lương', width: 24 },
  { key: 'note', header: 'Phòng ban' },
] as const satisfies { key: TColumn; header: string; width?: number }[];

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
      [textCell("'=1+1"), textCell(), textCell(), toErrorCell('Sai mã')],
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
