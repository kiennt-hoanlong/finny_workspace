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
  description: '=1+1',
  lines: [],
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

describe('the file for MISA (FIN-02 QT-89 f, j, p)', () => {
  it('has one sheet, with the columns of MISA and the first export after them', async () => {
    const [vouchers, ...others] = await readBack(
      composeMisaSheets([{ entry, firstExportNo: 3, rows: [row] }], null),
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
  });

  it('has a second sheet as soon as the period was exported before, changed or not', async () => {
    const changes = Object.values(EMisaChange).map((change) => ({ entry, change }));
    const [, comparison] = await readBack(composeMisaSheets([], changes));
    expect(comparison?.sheet).toBe('Thay đổi so với lần xuất trước');
    expect(comparison?.data.map((cells) => cells[2])).toEqual([
      'Thay đổi',
      'Mới',
      'Đã sửa (Cần xuất lại)',
      'Đã đảo',
      'Đã hủy',
    ]);
    expect(await readBack(composeMisaSheets([], []))).toHaveLength(2);
  });

  it('is named after the company, the period and the moment in Vietnam', () => {
    const at = new Date('2027-01-31T17:05:09Z');
    expect(composeMisaFileName('HL', '2027-01-01', at)).toBe(
      'HL-so-nhat-ky-chung-01-2027-20270201-000509.xlsx',
    );
    expect(composeMisaFileName('A/B 1', '2027-01-01', at)).toMatch(/^A_B_1-so-nhat-ky-chung-/);
  });
});
