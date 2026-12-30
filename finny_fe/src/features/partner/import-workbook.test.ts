import {
  EPartnerImportSource,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_GROUPS_MAX,
  PARTNER_IMPORT_MAX_ROWS,
} from '@finny/shared';
import writeXlsxFile from 'write-excel-file/browser';

import { createI18n } from '@/i18n';
import en from '@/i18n/locales/en/partner.json';
import vi from '@/i18n/locales/vi/partner.json';
import { partnerImportErrorRowFixture } from '@/test-utils';

import { PARTNER_IMPORT_COLUMNS } from './import-columns';
import { readPartnerImportFile } from './import-file';
import {
  buildPartnerImportErrorFile,
  buildPartnerImportTemplate,
  getPartnerImportErrorFileName,
  toPartnerImportErrorFileRows,
} from './import-workbook';

import type { Sheet } from 'write-excel-file/browser';

import type { TPartnerImportHeaders } from './import-file';

const t = createI18n('vi').getFixedT('vi', 'partner');

const headers: TPartnerImportHeaders = (key) => [vi.import.column[key], en.import.column[key]];

const toFile = async (sheets: Sheet<Blob>[], name: string) =>
  new File([await writeXlsxFile(sheets).toBlob()], name);

/** What a cell shows: a plain value, or the value of a styled cell. */
const getText = (cell: unknown): unknown =>
  cell !== null && typeof cell === 'object' && 'value' in cell ? cell.value : cell;

const errorRow = {
  ...partnerImportErrorRowFixture,
  cells: { ...partnerImportErrorRowFixture.cells, taxCode: '0101234567' },
};

describe('buildPartnerImportTemplate', () => {
  it('puts the columns of the template in its header row, required ones marked', () => {
    const [data] = buildPartnerImportTemplate(t);
    const header = data?.data[0]?.map(getText);

    expect(header).toHaveLength(PARTNER_IMPORT_COLUMNS.length);
    expect(header?.slice(0, 4)).toEqual([
      'Mã đối tác',
      'Tên đối tác *',
      'Tên viết tắt',
      'Loại đối tác *',
    ]);
    expect(header?.slice(-4)).toEqual(['Ngân hàng', 'Số tài khoản', 'Chủ tài khoản', 'Chi nhánh']);
  });

  it('formats every row a file may hold as text, so a tax code keeps its leading zero', () => {
    const [data] = buildPartnerImportTemplate(t);

    expect(data?.data).toHaveLength(PARTNER_IMPORT_MAX_ROWS + 1);
    expect(data?.data[PARTNER_IMPORT_MAX_ROWS]?.[5]).toEqual({ type: String, format: '@' });
  });

  it('explains every column on the guide sheet, with the limits', () => {
    const [, guide] = buildPartnerImportTemplate(t);
    const lines = guide?.data.map((row) => row.map(getText).join(' | '));

    expect(guide?.sheet).toBe('Hướng dẫn');
    expect(lines).toContain('Mỗi tệp tối đa 5.000 dòng hoặc 5 MB.');
    expect(lines).toContain('Cột | Cách nhập | Số ký tự tối đa');
    expect(lines).toContain(
      'Loại đối tác | Bắt buộc. Gõ Tổ chức hoặc Cá nhân; hộ kinh doanh, cá nhân kinh doanh gõ Cá nhân | ',
    );
    // A row may go without a tax code (QT-04 a).
    expect(lines?.find((line) => line.startsWith('Mã số thuế | '))).toContain(
      'Để trống nếu chưa có, bổ sung sau bằng nút Sửa ở trang chi tiết đối tác',
    );
    expect(lines).toContain(
      'Nước ngoài | Gõ Có nếu đối tác ở nước ngoài. Gõ Không hoặc để trống nếu ở trong nước | ',
    );
    expect(lines).toContain(
      'Địa chỉ | Địa chỉ trên hóa đơn. Ví dụ: 12 Láng Hạ, Đống Đa, Hà Nội | 500',
    );
    expect(
      lines?.some((line) =>
        line.startsWith(`Mã đối tác | Mã đang dùng bên MISA, tối đa ${PARTNER_CODE_MAX_LENGTH}`),
      ),
    ).toBe(true);
    // A group code is matched in any case (Q13): the guide does not ask for the case of the catalog.
    const groupLine = lines?.find((line) => line.startsWith('Nhóm | '));
    expect(groupLine).toContain(`Mã nhóm đối tác đang dùng, như trong danh mục.`);
    expect(groupLine).toContain(`tối đa ${PARTNER_GROUPS_MAX} nhóm`);
    expect(groupLine).not.toMatch(/chữ hoa|chữ thường/);
    // The file takes no account at "Ngân hàng nước ngoài" (Q39), though the bank picker offers it.
    expect(lines?.find((line) => line.startsWith('Ngân hàng | '))).toContain(
      'Tệp nhập không nhận tài khoản ở ngân hàng nước ngoài: tài khoản đó thêm ở trang chi tiết đối tác',
    );
  });

  it('wraps the long guide of a column in its cell', () => {
    const [, guide] = buildPartnerImportTemplate(t);
    const kindLine = guide?.data.find((row) => getText(row[0]) === 'Loại đối tác');

    expect(kindLine?.[1]).toMatchObject({ wrap: true });
  });

  it('reads back as the template with no rows', async () => {
    const file = await toFile(buildPartnerImportTemplate(t), 'Mau-nhap-doi-tac.xlsx');

    expect(await readPartnerImportFile(file, headers)).toEqual({ file: null, problem: 'noRows' });
  });
});

describe('buildPartnerImportErrorFile', () => {
  it('lists the row number and the reason before the columns of the template', () => {
    const [data] = buildPartnerImportErrorFile(toPartnerImportErrorFileRows([errorRow], t), t);

    expect(data?.data[0]?.slice(0, 3).map(getText)).toEqual(['Dòng', 'Lý do', 'Mã đối tác']);
    expect(data?.data[1]?.slice(0, 3).map(getText)).toEqual([
      3,
      'Chưa nhập Tên đối tác. Hãy nhập Tên đối tác',
      'DT00128',
    ]);
  });

  it('can be corrected and uploaded again as it is', async () => {
    const sheets = buildPartnerImportErrorFile(toPartnerImportErrorFileRows([errorRow], t), t);
    const file = await toFile(sheets, 'Dong-loi-DanhBaDoiTac.xlsx');

    const result = await readPartnerImportFile(file, headers);

    expect(result.file?.rows).toEqual([{ rowNumber: 1, cells: errorRow.cells }]);
  });

  it('is named after the file of the import', () => {
    const run = {
      source: EPartnerImportSource.Excel,
      fileName: 'DanhBaDoiTac.xlsx',
      externalSystem: null,
    };

    expect(getPartnerImportErrorFileName(run, t)).toBe('Dong-loi-DanhBaDoiTac.xlsx');
  });
});
