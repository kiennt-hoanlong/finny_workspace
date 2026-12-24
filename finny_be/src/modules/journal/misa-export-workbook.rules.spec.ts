import { EJournalEntryStatus } from '@finny/shared';
import readXlsxFile from 'read-excel-file/node';
import writeXlsxFile from 'write-excel-file/node';
import { EMisaChange } from './misa-export-comparison.rules';
import { MISA_VOUCHER_COLUMNS } from './misa-export-template';
import { composeMisaFileName, composeMisaSheets } from './misa-export-workbook.rules';
import { IMisaPeriodEntry } from './misa-export.rules';

const entry: IMisaPeriodEntry = {
  id: 'e1',
  entryNumber: 'BT-2027-00001',
  entryNumberSeq: 1,
  postingDate: '2027-01-12',
  documentDate: '2027-01-10',
  status: EJournalEntryStatus.Posted,
  checksum: 'c1',
  description: '-Thuế hoãn lại',
  lines: [
    {
      lineNo: 1,
      pairNo: null,
      accountId: 'a243',
      accountCode: '243',
      debit: 12_050_000,
      credit: 0,
      partnerId: null,
      partnerCode: null,
      departmentId: null,
      expenseItemId: null,
      currencyCode: 'VND',
      description: '@Ghi tăng',
    },
    {
      lineNo: 2,
      pairNo: null,
      accountId: 'a821',
      accountCode: '8212',
      debit: 0,
      credit: 12_050_000,
      partnerId: null,
      partnerCode: null,
      departmentId: null,
      expenseItemId: null,
      currencyCode: 'VND',
      description: null,
    },
  ],
};

const row = {
  postingDate: '2027-01-12',
  documentDate: '2027-01-10',
  entryNumber: 'BT-2027-00001',
  entryDescription: '=1+1',
  description: '+84 912',
  debitAccountCode: '6422',
  creditAccountCode: '0331',
  amount: 12_050_000,
  debitPartnerCode: null,
  creditPartnerCode: 'DT00150',
};

/** The sheets as a program that opens the file reads them. */
const readBack = async (sheets: ReturnType<typeof composeMisaSheets>) =>
  readXlsxFile(await writeXlsxFile(sheets).toBuffer());

const day = (text: string): Date => new Date(`${text}T00:00:00Z`);

describe('the file for MISA (FIN-02 QT-89 e, f, j, p)', () => {
  it('has two sheets, the first with the columns of MISA and the first export after them', async () => {
    const [vouchers, manual, ...others] = await readBack(
      composeMisaSheets({ main: [{ entry, firstExportNo: 3, rows: [row] }], manual: [] }, null),
    );
    expect(others).toEqual([]);
    expect(vouchers?.sheet).toBe('Chứng từ nghiệp vụ khác');
    expect(vouchers?.data).toEqual([
      [...MISA_VOUCHER_COLUMNS.map(({ header }) => header), 'Xuất lần đầu ở lần số'],
      [
        day('2027-01-12'),
        day('2027-01-10'),
        'BT-2027-00001',
        "'=1+1",
        "'+84 912",
        '6422',
        '0331',
        12_050_000,
        null,
        'DT00150',
        3,
      ],
    ]);
    expect(manual?.sheet).toBe('Nhập tay vào MISA');
    expect(manual?.data).toHaveLength(1);
  });

  it('lists the entries to type by hand line by line, with the accounts of Finny', async () => {
    const [, manual] = await readBack(composeMisaSheets({ main: [], manual: [entry] }, null));
    expect(manual?.data).toEqual([
      ['Số bút toán', 'Ngày hạch toán', 'Diễn giải', 'Tài khoản Finny', 'Bên', 'Số tiền'],
      ['BT-2027-00001', day('2027-01-12'), "'@Ghi tăng", '243', 'Nợ', 12_050_000],
      ['BT-2027-00001', day('2027-01-12'), "'-Thuế hoãn lại", '8212', 'Có', 12_050_000],
    ]);
  });

  it('has the third sheet as soon as the period was exported before, changed or not', async () => {
    const plan = { main: [], manual: [] };
    const changes = Object.values(EMisaChange).map((change) => ({ entry, change }));
    const [, , comparison] = await readBack(composeMisaSheets(plan, changes));
    expect(comparison?.sheet).toBe('Thay đổi so với lần xuất trước');
    expect(comparison?.data.map((cells) => cells[2])).toEqual([
      'Thay đổi',
      'Mới',
      'Đã sửa (Cần xuất lại)',
      'Đã đảo',
      'Đã hủy',
    ]);
    expect(await readBack(composeMisaSheets(plan, []))).toHaveLength(3);
  });

  it('is named after the company, the period and the moment in Vietnam', () => {
    const at = new Date('2027-01-31T17:05:09Z');
    expect(composeMisaFileName('HL', '2027-01-01', at)).toBe(
      'HL-so-nhat-ky-chung-01-2027-20270201-000509.xlsx',
    );
    expect(composeMisaFileName('A/B 1', '2027-01-01', at)).toMatch(/^A_B_1-so-nhat-ky-chung-/);
  });
});
