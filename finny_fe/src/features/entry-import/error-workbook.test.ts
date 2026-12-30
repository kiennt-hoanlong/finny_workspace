import { EEntryImportFaultCode, ENTRY_IMPORT_TEMPLATE_COLUMNS } from '@finny/shared';

import { createI18n } from '@/i18n';

import { buildErrorWorkbook } from './error-workbook';

import type { IEntryImportErrorFile } from '@finny/shared';

const t = createI18n('vi').getFixedT('vi', 'entryImport');

const cellsOf = (over: Partial<Record<string, string | number | null>>) =>
  ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ header }) => over[header] ?? null);

const file: IEntryImportErrorFile = {
  fileName: 'so-nhat-ky-chung-07-2025.xlsx',
  skipped: [
    {
      documentNumber: 'PC00003',
      rowNos: [3, 4],
      faults: [
        { rowNo: 3, code: EEntryImportFaultCode.DocumentDateInvalid, params: {} },
        { rowNo: 3, code: EEntryImportFaultCode.AmountInvalid, params: {} },
      ],
      totalAmount: null,
    },
  ],
  rows: [
    { rowNo: 3, cells: cellsOf({ 'Số chứng từ': 'PC00003', 'Số tiền': 0 }) },
    {
      rowNo: 4,
      cells: cellsOf({ 'Số chứng từ': 'PC00003', 'Tài khoản Nợ': 6427, 'Số tiền': 5_000_000 }),
    },
  ],
};

describe('buildErrorWorkbook ("Tải tệp lỗi")', () => {
  const [sheet, ...others] = buildErrorWorkbook(file, t);
  const [header = [], ...rows] = sheet?.data ?? [];
  const valuesOf = (cells: (typeof rows)[number]) =>
    cells.map((cell) => (cell && typeof cell === 'object' && 'value' in cell ? cell.value : null));

  it('has the columns of the template, for the corrected file to be taken in, then "Lỗi"', () => {
    expect(others).toEqual([]);
    expect(valuesOf(header)).toEqual([
      ...ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ header: name, isRequired }) =>
        isRequired ? `${name}*` : name,
      ),
      'Lỗi',
    ]);
  });

  it('puts what is wrong at the row, a sentence a line, and every row of the document in', () => {
    expect(rows).toHaveLength(2);
    expect(valuesOf(rows[0] ?? []).at(-1)).toBe(
      [
        'Chứng từ PC00003 (dòng 3 của tệp) bị bỏ qua: ngày chứng từ để trống hoặc sai định dạng. Hãy điền ngày theo dd/mm/yyyy',
        'Chứng từ PC00003 (dòng 3 của tệp) bị bỏ qua: số tiền không hợp lệ. Số tiền phải lớn hơn 0 và là số đồng nguyên',
      ].join('\n'),
    );
    expect(valuesOf(rows[1] ?? []).at(-1)).toBe('');
  });

  const cellAt = (row: (typeof rows)[number] | undefined, name: string) =>
    row?.[ENTRY_IMPORT_TEMPLATE_COLUMNS.findIndex(({ header: other }) => other === name)];

  it('keeps an amount a number, for the user to go on with', () => {
    const [, second] = rows;

    expect(cellAt(second, 'Số tiền')).toEqual({ value: 5_000_000, type: Number, format: '#,##0' });
    expect(cellAt(second, 'Số tiền nguyên tệ')).toEqual({ type: Number, format: '#,##0' });
  });

  it('does not cut the digits of an account by thousands', () => {
    expect(cellAt(rows[1], 'Tài khoản Nợ')).toEqual({ value: 6427, type: Number });
  });
});
