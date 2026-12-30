import { EPayrollFileIssueCode, PAYROLL_IMPORT_MAX_ROWS } from '@finny/shared';
import readXlsxFile from 'read-excel-file/node';
import type { TWorkbookCell } from '../../storage/workbook-reader';
import { readPayrollSheet, TPayrollSheetReading } from './payroll-import-file.rules';
import { composePayrollTemplate, PAYROLL_TEMPLATE_COLUMNS } from './payroll-import-template';

const HEADER = PAYROLL_TEMPLATE_COLUMNS.map(({ header }) => header);
/** A cell of its own under each header, so that one read from the wrong place shows. */
const ROW: TWorkbookCell[] = HEADER.map((_header, index) => `ô ${index + 1}`);

const sheetOf = (rows: TWorkbookCell[][]) => ({ filledRowCount: rows.length, rows });

const read = (header: TWorkbookCell[], ...rows: TWorkbookCell[][]): TPayrollSheetReading =>
  readPayrollSheet([sheetOf([header, ...rows])]);

/** The number of each row, then its cells in the order of the template. */
const cellsOf = ({ rows }: TPayrollSheetReading) =>
  rows?.map(({ lineNo, cellOf }) => [
    lineNo,
    ...PAYROLL_TEMPLATE_COLUMNS.map(({ column }) => cellOf(column)),
  ]);

const refusedFor = (code: EPayrollFileIssueCode, params?: Record<string, unknown>) => ({
  rows: null,
  issue: params === undefined ? { code } : { code, params },
});

describe('the sheet of a payroll file (UC 4.16, 2a)', () => {
  it('reads the template Finny gives, which has no row', async () => {
    const sheets = await readXlsxFile(await composePayrollTemplate());
    expect(sheets).toHaveLength(1);
    expect(sheets[0]?.data[0]).toEqual([
      'Mã nhân viên*',
      'Tháng lương*',
      'Lương*',
      'Phụ cấp',
      'BHXH nhân viên',
      'BHYT nhân viên',
      'BHTN nhân viên',
      'Thuế thu nhập cá nhân',
      'Thực lĩnh*',
      'Tài khoản chi phí*',
      'BHXH pháp nhân',
      'BHYT pháp nhân',
      'BHTN pháp nhân',
      'Kinh phí công đoàn',
      'Tạm ứng trừ lương',
      'Khoản trừ khác',
      'Phòng ban',
    ]);
    expect(readPayrollSheet(sheets.map(({ data }) => sheetOf(data)))).toEqual(
      refusedFor(EPayrollFileIssueCode.NoRows),
    );
  });

  it('finds the columns by name, moved, with the accents of a Mac, among others', () => {
    const header = [...HEADER]
      .reverse()
      .map((name) => `  ${name.toUpperCase()} * `.normalize('NFD'));
    const reading = read(['Ghi chú', ...header], ['x', ...[...ROW].reverse()]);
    expect(cellsOf(reading)).toEqual([[2, ...ROW]]);
  });

  it('reads a file made from the template of before v0.4.0', () => {
    const header = PAYROLL_TEMPLATE_COLUMNS.map(({ header: name, oldHeader = name }) => oldHeader);
    expect(header).toEqual(
      expect.arrayContaining(['Thuế TNCN', 'BHXH công ty', 'BHYT công ty', 'BHTN công ty']),
    );
    expect(cellsOf(read(header, ROW))).toEqual([[2, ...ROW]]);
  });

  it.each([
    [
      'required columns are missing',
      HEADER.filter((name) => name !== 'Lương' && name !== 'Thực lĩnh'),
      ['Lương', 'Thực lĩnh'],
    ],
    [
      'an optional column is missing',
      HEADER.filter((name) => name !== 'BHXH pháp nhân'),
      ['BHXH pháp nhân'],
    ],
    ['the first row is no header', ROW, HEADER],
    ['the first row is empty', [], HEADER],
  ])('names what the file lacks when %s', (_case, header, columns) => {
    expect(read(header, ROW)).toEqual(
      refusedFor(EPayrollFileIssueCode.ColumnsMissing, { columns }),
    );
  });

  it.each([
    ['the same name', 'Lương', 'Lương'],
    ['its old name beside the new one', 'Thuế TNCN', 'Thuế thu nhập cá nhân'],
  ])('refuses a column that is there twice, by %s', (_case, extra, column) => {
    expect(read([...HEADER, extra], ROW)).toEqual(
      refusedFor(EPayrollFileIssueCode.ColumnRepeated, { column }),
    );
  });

  it('refuses a workbook without a sheet, or with two', () => {
    const sheet = sheetOf([HEADER, ROW]);
    const notOne = refusedFor(EPayrollFileIssueCode.NotOneSheet);
    expect(readPayrollSheet([])).toEqual(notOne);
    expect(readPayrollSheet([sheet, sheet])).toEqual(notOne);
  });

  it('numbers the rows as Excel does, those that say nothing left out', () => {
    const blank: TWorkbookCell[] = [null, '  '];
    const total = [...HEADER.map(() => null), 'Tổng cộng'];
    const reading = read([...HEADER, 'Ghi chú'], ROW, [], blank, ROW, total);
    expect(cellsOf(reading)).toEqual([
      [2, ...ROW],
      [5, ...ROW],
    ]);
  });

  it('takes 5,000 rows, the blank ones not counted, and no more', () => {
    const rows = Array.from({ length: PAYROLL_IMPORT_MAX_ROWS }, () => ROW);
    expect(read(HEADER, [null, ' '], ...rows).rows).toHaveLength(PAYROLL_IMPORT_MAX_ROWS);
    expect(read(HEADER, ...rows, ROW)).toEqual(
      refusedFor(EPayrollFileIssueCode.TooManyRows, { rowCount: PAYROLL_IMPORT_MAX_ROWS + 1 }),
    );
  });

  it('counts the rows of a sheet too long to be handed over, but for its header', () => {
    expect(readPayrollSheet([{ filledRowCount: 90_001, rows: null }])).toEqual(
      refusedFor(EPayrollFileIssueCode.TooManyRows, { rowCount: 90_000 }),
    );
  });

  it('takes a row for one when all it has is a formula nobody worked out', () => {
    const unsolved = HEADER.map((_header, index) => (index === 0 ? { error: '' } : null));
    expect(cellsOf(read(HEADER, unsolved))).toEqual([[2, ...unsolved]]);
  });
});
