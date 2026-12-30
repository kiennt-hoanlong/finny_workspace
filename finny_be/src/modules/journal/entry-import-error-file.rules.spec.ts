import { EEntryImportColumn, ENTRY_IMPORT_TEMPLATE_COLUMNS } from '@finny/shared';
import { importRows, TImportCells } from '../../testing/entry-import.fixtures';
import { composeErrorFile } from './entry-import-error-file.rules';

const FILE_NAME = 'so-nhat-ky-chung-07-2025.xlsx';

const errorFileOf = (rowNos: number[], ...rows: TImportCells[]) =>
  composeErrorFile(
    FILE_NAME,
    [{ documentNumber: 'PC00001', rowNos, faults: [], totalAmount: null }],
    importRows(...rows),
  );

const cellOf = (cells: TImportCells, column: EEntryImportColumn) => {
  const [row] = errorFileOf([2], cells).rows;
  return row?.cells[ENTRY_IMPORT_TEMPLATE_COLUMNS.findIndex((each) => each.column === column)];
};

describe('entry import: "Tải tệp lỗi"', () => {
  it('has every row of the documents left out, by the columns of the template', () => {
    const { fileName, rows } = errorFileOf([2, 4], {}, { documentNumber: 'PC00002' }, {});
    expect(fileName).toBe(FILE_NAME);
    expect(rows.map(({ rowNo }) => rowNo)).toEqual([2, 4]);
    expect(rows[0]?.cells).toEqual([
      '05/07/2025',
      'PC00001',
      'Phiếu chi',
      'Trả tiền hàng tháng 7',
      '331',
      '1121',
      null,
      null,
      20_000_000,
      'DT00125',
      null,
      null,
      'VCB-MD',
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it('keeps a cell as the user typed it, so that the file can be sent again', () => {
    expect(cellOf({ documentDate: '31/02/2025' }, 'documentDate')).toBe('31/02/2025');
    expect(cellOf({ documentDate: new Date('2025-07-05T00:00:00Z') }, 'documentDate')).toBe(
      '05/07/2025',
    );
    expect(cellOf({ amount: 1000.55 }, 'amount')).toBe(1000.55);
    expect(cellOf({ amount: '500,000' }, 'amount')).toBe('500,000');
    expect(cellOf({ currency: 'usd' }, 'currency')).toBe('USD');
    expect(cellOf({}, 'currency')).toBeNull();
  });

  it('leaves a cell empty that shows an error of Excel', () => {
    expect(cellOf({ amount: { error: '#N/A' } }, 'amount')).toBeNull();
  });
});
