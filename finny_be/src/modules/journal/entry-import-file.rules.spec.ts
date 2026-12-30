import {
  EEntryImportColumn,
  EEntryImportFileIssueCode,
  ENTRY_IMPORT_MAX_ROWS,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
} from '@finny/shared';
import {
  IMPORT_HEADER,
  importCells,
  importRows,
  importSheet,
} from '../../testing/entry-import.fixtures';
import { ENTRY_IMPORT_ROWS_READ, readEntryImportRows } from './entry-import-file.rules';

const read = (...rows: Parameters<typeof importSheet>[0]) =>
  readEntryImportRows([importSheet(rows)]);

const placeOf = (column: EEntryImportColumn): number =>
  ENTRY_IMPORT_TEMPLATE_COLUMNS.findIndex((each) => each.column === column);

const without = (cells: ReturnType<typeof importCells>, column: EEntryImportColumn) =>
  cells.filter((_cell, index) => index !== placeOf(column));

describe('entry import: which files are taken (UC 4.17 2a)', () => {
  it('reads each column of the template into its place', () => {
    const [row] = importRows({
      documentNumber: 'PT00001',
      misaDebitAccount: 1121,
      misaCreditAccount: '131',
      debitAccount: '1122',
      creditAccount: 131,
      amount: 25_000_000,
      debitParty: null,
      creditParty: 'DT00140',
      debitFundSource: 'VCB-USD',
      creditFundSource: null,
      department: 'KT',
      expenseItem: 'Thuê văn phòng',
      currency: 'usd',
      foreignAmount: '1.000,00',
      dueDate: '09/08/2025',
      postingDate: '02/08/2025',
    });
    expect(row).toEqual({
      rowNo: 2,
      brokenCells: [],
      documentDate: { text: '05/07/2025', value: '2025-07-05' },
      postingDate: { text: '02/08/2025', value: '2025-08-02' },
      dueDate: { text: '09/08/2025', value: '2025-08-09' },
      documentNumber: 'PT00001',
      voucherTypeName: 'Phiếu chi',
      description: 'Trả tiền hàng tháng 7',
      debit: {
        misaAccountCode: '1121',
        accountCode: '1122',
        partyCode: '',
        fundSourceCode: 'VCB-USD',
      },
      credit: {
        misaAccountCode: '131',
        accountCode: '131',
        partyCode: 'DT00140',
        fundSourceCode: '',
      },
      amount: { text: '25.000.000', value: '25000000' },
      currencyCode: 'USD',
      isCurrencyGiven: true,
      foreignAmount: { text: '1.000,00', value: '1000' },
      departmentCode: 'KT',
      expenseItemName: 'Thuê văn phòng',
    });
  });

  it('reads an empty currency as dong, and tells it from one that is given', () => {
    const [empty, dong] = importRows({}, { currency: 'VND' });
    expect(empty).toMatchObject({ currencyCode: 'VND', isCurrencyGiven: false });
    expect(dong).toMatchObject({ currencyCode: 'VND', isCurrencyGiven: true });
  });

  it('finds the columns by name: moved, in capitals, marked required, among others', () => {
    const header = [...IMPORT_HEADER].reverse().map((name) => ` ${name.toUpperCase()} * `);
    const cells = [...importCells()].reverse();
    const file = read([...header, 'Tỷ giá', 'Lỗi', null], [...cells, 25_400, 'số tiền sai', null]);
    expect(file.rows).toHaveLength(1);
    expect(file.rows?.[0]).toMatchObject({ documentNumber: 'PC00001' });
  });

  it('takes a file of the first template, without the due date and the posting date', () => {
    const { DueDate, PostingDate } = EEntryImportColumn;
    const cut = (cells: ReturnType<typeof importCells>) =>
      without(without(cells, PostingDate), DueDate);
    const file = read(cut(IMPORT_HEADER), cut(importCells()));
    expect(file.rows?.[0]).toMatchObject({
      dueDate: { text: '', value: null },
      postingDate: { text: '', value: null },
    });
  });

  it('refuses a file without a column of the template, and names all it lacks', () => {
    const { Amount, Currency } = EEntryImportColumn;
    const cut = (cells: ReturnType<typeof importCells>) =>
      without(without(cells, Currency), Amount);
    expect(read(cut(IMPORT_HEADER), cut(importCells()))).toEqual({
      rows: null,
      issue: {
        code: EEntryImportFileIssueCode.ColumnsMissing,
        params: { columns: ['Số tiền', 'Loại tiền'] },
      },
    });
  });

  it('refuses a file with one column twice', () => {
    expect(read([...IMPORT_HEADER, 'số tiền'], [...importCells(), 5])).toEqual({
      rows: null,
      issue: { code: EEntryImportFileIssueCode.ColumnRepeated, params: { column: 'Số tiền' } },
    });
  });

  it('refuses a file of two sheets, and one of none', () => {
    const sheet = importSheet([IMPORT_HEADER, importCells()]);
    const refusal = {
      rows: null,
      issue: { code: EEntryImportFileIssueCode.NotOneSheet, params: {} },
    };
    expect(readEntryImportRows([sheet, importSheet([], 'Sheet2')])).toEqual(refusal);
    expect(readEntryImportRows([])).toEqual(refusal);
  });

  it('refuses a file with a header and nothing under it, and an empty one', () => {
    const blank = IMPORT_HEADER.map(() => null);
    expect(read(IMPORT_HEADER, blank)).toEqual({
      rows: null,
      issue: { code: EEntryImportFileIssueCode.NoRows, params: {} },
    });
    expect(read()).toMatchObject({ issue: { code: EEntryImportFileIssueCode.ColumnsMissing } });
  });
});

describe('entry import: the rows of a file', () => {
  it('leaves out empty rows and keeps the numbers Excel gives the others', () => {
    const blank = IMPORT_HEADER.map(() => null);
    const file = read(IMPORT_HEADER, importCells(), blank, importCells({ documentNumber: 'PC2' }));
    expect(file.rows?.map(({ rowNo, documentNumber }) => [rowNo, documentNumber])).toEqual([
      [2, 'PC00001'],
      [4, 'PC2'],
    ]);
  });

  it('takes a row with something beside the template only for an empty one', () => {
    const blank = IMPORT_HEADER.map(() => null);
    const file = read([...IMPORT_HEADER, 'STT'], [...importCells(), 1], [...blank, 2]);
    expect(file.rows).toHaveLength(1);
  });

  it('names the broken cells of a row, which is not empty for having nothing else', () => {
    const { Amount, PostingDate } = EEntryImportColumn;
    const alone = IMPORT_HEADER.map((_cell, index) =>
      index === placeOf(Amount) ? { error: '' } : null,
    );
    const file = read(IMPORT_HEADER, importCells({ postingDate: { error: '#N/A' } }), alone);
    expect(file.rows?.map(({ rowNo, brokenCells }) => [rowNo, brokenCells])).toEqual([
      [2, [{ column: PostingDate, header: 'Ngày hạch toán', error: '#N/A' }]],
      [3, [{ column: Amount, header: 'Số tiền', error: '' }]],
    ]);
  });

  it('leaves a broken cell beside the template alone', () => {
    const file = read([...IMPORT_HEADER, 'Tỷ giá'], [...importCells(), { error: '#N/A' }]);
    expect(file.rows).toMatchObject([{ rowNo: 2, brokenCells: [] }]);
  });

  it('takes 10,000 rows, the empty ones not counted, and not one more', () => {
    const cells = importCells();
    const blank = IMPORT_HEADER.map(() => null);
    const full = Array.from({ length: ENTRY_IMPORT_MAX_ROWS }, () => cells);
    expect(read(IMPORT_HEADER, ...full, blank, blank).rows).toHaveLength(ENTRY_IMPORT_MAX_ROWS);
    expect(read(IMPORT_HEADER, ...full, blank, cells)).toEqual({
      rows: null,
      issue: { code: EEntryImportFileIssueCode.TooManyRows, params: { rowCount: 10_001 } },
    });
  });

  it('says how many rows a file has when the reader kept them to itself', () => {
    const sheet = { name: 'Sheet1', filledRowCount: ENTRY_IMPORT_ROWS_READ + 1, rows: null };
    expect(readEntryImportRows([sheet])).toEqual({
      rows: null,
      issue: { code: EEntryImportFileIssueCode.TooManyRows, params: { rowCount: 50_000 } },
    });
  });
});
