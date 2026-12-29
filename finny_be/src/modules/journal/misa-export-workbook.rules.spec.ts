import { EJournalEntryStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import readXlsxFile from 'read-excel-file/node';
import writeXlsxFile from 'write-excel-file/node';
import { EMisaChange } from './misa-export-comparison.rules';
import { IMisaVoucherRow } from './misa-export-template';
import { composeMisaFileName, composeMisaSheets } from './misa-export-workbook.rules';
import { IMisaPeriodEntry } from './misa-export.rules';

const entry: IMisaPeriodEntry = {
  id: 'e1',
  entryNumber: 'BT-2027-00001',
  entryNumberSeq: 1,
  postingDate: '2027-01-12',
  documentDate: '2027-01-10',
  documentNumber: 'PC-2027-00009',
  status: EJournalEntryStatus.Posted,
  checksum: 'c1',
  description: '=1+1',
  currencyCode: 'VND',
  lines: [],
};

const row: IMisaVoucherRow = {
  postingDate: '2027-01-12',
  documentDate: '2027-01-10',
  documentNumber: 'PC-2027-00009',
  entryDescription: '=1+1',
  description: '+84 912',
  debitAccountCode: '6422',
  creditAccountCode: '0331',
  amount: 12_050_000,
  currencyCode: 'VND',
  foreign: null,
  debitPartyCode: null,
  creditPartyCode: 'DT00150',
};

/** The sheets as a program that opens the file reads them. */
const readBack = async (sheets: ReturnType<typeof composeMisaSheets>) =>
  readXlsxFile(await writeXlsxFile(sheets).toBuffer());

const day = (text: string): Date => new Date(`${text}T00:00:00Z`);

describe('the file for MISA (FIN-02 QT-89 f, j, p)', () => {
  it('has one sheet, with the columns of MISA and those of Finny after them', async () => {
    const [vouchers, ...others] = await readBack(
      composeMisaSheets([{ entry, firstExportNo: 3, rows: [row] }], null),
    );
    expect(others).toEqual([]);
    expect(vouchers?.sheet).toBe('Chứng từ nghiệp vụ khác');
    expect(vouchers?.data).toEqual([
      [
        'Ngày hạch toán (*)',
        'Ngày chứng từ (*)',
        'Số chứng từ (*)',
        'Diễn giải',
        'Diễn giải (Hạch toán)',
        'TK Nợ (*)',
        'TK Có (*)',
        'Số tiền',
        'Loại tiền',
        'Số tiền nguyên tệ',
        'Tỷ giá',
        'Đối tượng Nợ',
        'Đối tượng Có',
        'Số bút toán Finny',
        'Xuất lần đầu ở lần số',
      ],
      [
        day('2027-01-12'),
        day('2027-01-10'),
        'PC-2027-00009',
        "'=1+1",
        "'+84 912",
        '6422',
        '0331',
        12_050_000,
        'VND',
        null,
        null,
        null,
        'DT00150',
        'BT-2027-00001',
        3,
      ],
    ]);
  });

  it('has the dollars and the rate of a row as numbers, and the number on the paper as it is', async () => {
    const inDollars = (amount: string, exchangeRate: string | null): IMisaVoucherRow => ({
      ...row,
      documentNumber: '-HD 12',
      currencyCode: 'USD',
      foreign: {
        amount: new Prisma.Decimal(amount),
        exchangeRate: exchangeRate === null ? null : new Prisma.Decimal(exchangeRate),
      },
    });
    const rows = [
      inDollars('1000', '25480'),
      inDollars('300.5', '25480.333333'),
      { ...row, currencyCode: 'USD' },
    ];
    const [vouchers] = await readBack(
      composeMisaSheets([{ entry, firstExportNo: null, rows }], null),
    );
    expect(vouchers?.data.slice(1).map((cells) => [cells[2], ...cells.slice(8, 11)])).toEqual([
      ['-HD 12', 'USD', 1000, 25_480],
      ['-HD 12', 'USD', 300.5, 25_480.333333],
      ['PC-2027-00009', 'USD', null, null],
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
    expect(composeMisaFileName('HL', '2027-01-01', at)).toBe('HL-01-2027-20270201-0005.xlsx');
    expect(composeMisaFileName('A/B 1', '2027-01-01', at)).toBe('A_B_1-01-2027-20270201-0005.xlsx');
  });
});
