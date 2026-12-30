import { EEntryImportMarkCode, EEntrySide } from '@finny/shared';

import { createI18n } from '@/i18n';

import { formatEntryImportMark, formatFindingParams } from './entry-import-text';

import type { TEntryImportMark } from '@finny/shared';

describe('formatFindingParams', () => {
  it('writes days, months and figures as the screens do, and a list in one line', () => {
    expect(
      formatFindingParams({
        date: '2027-01-05',
        from: '2025-07-01',
        to: '2026-12-31',
        period: '2025-07',
        rowCount: 10_001,
        columns: ['Số tiền', 'Loại tiền'],
        value: null,
        accountCode: '6427',
      }),
    ).toEqual({
      date: '05/01/2027',
      from: '07/2025',
      to: '12/2026',
      period: '07/2025',
      rowCount: '10.001',
      columns: 'Số tiền, Loại tiền',
      value: '',
      accountCode: '6427',
    });
  });
});

describe('formatEntryImportMark', () => {
  const t = createI18n('vi').getFixedT('vi', 'entryImport');
  const tell = (
    code: TEntryImportMark['code'],
    params: TEntryImportMark['params'] = {},
    fileName?: string | null,
  ) => formatEntryImportMark(t, { rowNo: 5, code, params, fileName }, 'Mindra');

  it.each<Pick<TEntryImportMark, 'code' | 'params'> & { sentence: string }>([
    {
      code: EEntryImportMarkCode.VoucherTypeUnusable,
      params: { name: 'Phiếu tạm' },
      sentence:
        'loại chứng từ Phiếu tạm không dùng được. Hãy chọn loại chứng từ đang dùng ở FIN-02 trước khi ghi sổ',
    },
    {
      code: EEntryImportMarkCode.EmployeeRequired,
      params: { accountCode: '141' },
      sentence: 'tài khoản 141 chỉ nhận mã nhân viên. Hãy điền mã nhân viên của Mindra',
    },
    {
      code: EEntryImportMarkCode.FundSourceOfOtherAccount,
      params: { fundSourceCode: 'VCB01', accountCode: '1122' },
      sentence:
        'nguồn tiền VCB01 không gắn với tài khoản 1122. Hãy điền mã nguồn tiền của tài khoản 1122',
    },
    {
      code: EEntryImportMarkCode.DueDateBeforeDocumentDate,
      params: { dueDate: '2025-07-01', documentDate: '2025-07-03' },
      sentence:
        'hạn thanh toán 01/07/2025 trước ngày chứng từ 03/07/2025. Hãy điền hạn từ ngày chứng từ trở đi',
    },
  ])('says what the draft lacks ($code)', ({ code, params, sentence }) => {
    expect(tell(code, params)).toBe(`Dòng 5 của tệp: ${sentence}`);
  });

  it.each([
    { side: EEntrySide.Debit, box: 'Đối tượng Nợ' },
    { side: EEntrySide.Credit, box: 'Đối tượng Có' },
  ])('names the box of the $side side', ({ side, box }) => {
    expect(tell(EEntryImportMarkCode.PartyMissing, { accountCode: '331', side })).toBe(
      `Dòng 5 của tệp: tài khoản 331 bắt buộc có đối tượng mà ô ${box} để trống. Hãy điền mã đối tác hoặc mã nhân viên trước khi ghi sổ`,
    );
  });

  it('names the file where the row is of another than the one on screen', () => {
    expect(
      tell(EEntryImportMarkCode.DocumentNumberMissing, {}, 'so-nhat-ky-chung-08-2025.xlsx'),
    ).toBe(
      'Dòng 5 của tệp so-nhat-ky-chung-08-2025.xlsx: thiếu số chứng từ. Hãy điền số trên chứng từ gốc trước khi ghi sổ',
    );
  });
});
