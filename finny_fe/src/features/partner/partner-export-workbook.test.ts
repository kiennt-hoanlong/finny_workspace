import { EPartnerKind, maskPartnerNumber, parsePartnerImportFlag } from '@finny/shared';

import { createI18n } from '@/i18n';

import {
  buildPartnerExportSheets,
  getPartnerExportFileName,
  PARTNER_EXPORT_COLUMNS,
} from './partner-export-workbook';

import type { IPartnerExportRow } from '@finny/shared';

const t = createI18n('vi').getFixedT('vi', 'partner');
const tEn = createI18n('en').getFixedT('en', 'partner');

/** What a cell shows: a plain value, or the value of a styled cell. */
const getText = (cell: unknown): unknown =>
  cell !== null && typeof cell === 'object' && 'value' in cell ? cell.value : cell;

const organization: IPartnerExportRow = {
  code: 'DT00125',
  name: 'Công ty TNHH Vật tư Minh An',
  kind: EPartnerKind.Organization,
  taxCode: '0101234567',
  address: '12 Lê Lợi, Hoàn Kiếm, Hà Nội',
  phone: '0243 123 4567',
  email: 'ketoan@minhan.vn',
  isCustomer: true,
  isSupplier: true,
  groups: [
    { id: 'pg-1', code: 'VPP', name: 'Văn phòng phẩm' },
    { id: 'pg-2', code: 'VT', name: 'Vật tư xây dựng' },
  ],
};

/** A person, as an administrator receives one: the tax code masked (QT-34 b). */
const person: IPartnerExportRow = {
  code: 'DT00130',
  name: 'Nguyễn Văn An',
  kind: EPartnerKind.Individual,
  taxCode: maskPartnerNumber('8012345678'),
  address: null,
  phone: null,
  email: null,
  isCustomer: false,
  isSupplier: true,
  groups: [],
};

const buildSheet = (rows: IPartnerExportRow[], translate = t) => {
  const [sheet, ...others] = buildPartnerExportSheets(rows, translate);
  expect(others).toHaveLength(0);
  if (!sheet) throw new Error('The export writes a sheet');
  return sheet;
};

const columnIndex = (key: keyof IPartnerExportRow): number =>
  PARTNER_EXPORT_COLUMNS.findIndex((column) => column.key === key);

describe('buildPartnerExportSheets', () => {
  it('writes one sheet with the MISA columns, the header row frozen', () => {
    const sheet = buildSheet([organization]);

    expect(sheet.sheet).toBe('Đối tác');
    expect(sheet.stickyRowsCount).toBe(1);
    expect(sheet.columns).toHaveLength(PARTNER_EXPORT_COLUMNS.length);
    expect(sheet.data[0]?.map(getText)).toEqual([
      'Mã đối tác',
      'Tên đối tác',
      'Loại đối tác',
      'Mã số thuế',
      'Địa chỉ',
      'Điện thoại',
      'Email',
      'Là khách hàng',
      'Là nhà cung cấp',
      'Nhóm',
    ]);
    expect(sheet.data[0]?.[0]).toMatchObject({ fontWeight: 'bold' });
  });

  it('writes a partner per row: its kind in words, "Có" per role, its group codes', () => {
    const sheet = buildSheet([organization, person]);

    expect(sheet.data.slice(1).map((row) => row.map(getText))).toEqual([
      [
        'DT00125',
        'Công ty TNHH Vật tư Minh An',
        'Tổ chức',
        '0101234567',
        '12 Lê Lợi, Hoàn Kiếm, Hà Nội',
        '0243 123 4567',
        'ketoan@minhan.vn',
        'Có',
        'Có',
        'VPP,VT',
      ],
      [
        'DT00130',
        'Nguyễn Văn An',
        'Cá nhân',
        '******5678',
        null,
        undefined,
        null,
        null,
        'Có',
        null,
      ],
    ]);
  });

  it('writes a role in a word the import reads as yes, in both languages (UC 4.6 step 1)', () => {
    [t, tEn].forEach((translate) => {
      const [, row] = buildSheet([person], translate).data;
      const role = getText(row?.[columnIndex('isSupplier')]);

      expect(parsePartnerImportFlag(String(role))).toBe(true);
    });
  });

  it('keeps the code, the tax code and the phone as text, empty cells included', () => {
    const [, , row] = buildSheet([organization, person]).data;

    expect(
      [columnIndex('code'), columnIndex('taxCode'), columnIndex('phone')].map(
        (index) => row?.[index],
      ),
    ).toEqual([
      { value: 'DT00130', type: String, format: '@' },
      { value: '******5678', type: String, format: '@' },
      { value: undefined, type: String, format: '@' },
    ]);
  });

  it('writes the header alone when no partner matches', () => {
    expect(buildSheet([]).data).toHaveLength(1);
  });
});

describe('getPartnerExportFileName', () => {
  it('names the file after the day it is made', () => {
    expect(getPartnerExportFileName('2027-02-05', t)).toBe('DanhBaDoiTac-MISA-2027-02-05.xlsx');
  });
});
