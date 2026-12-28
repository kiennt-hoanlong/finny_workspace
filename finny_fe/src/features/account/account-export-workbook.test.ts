import { createI18n } from '@/i18n';
import { makeAccount } from '@/test-utils';

import { buildAccountExportSheets, getAccountExportFileName } from './account-export-workbook';

const t = createI18n('vi').getFixedT('vi', 'account');

const getText = (cell: unknown): unknown =>
  cell !== null && typeof cell === 'object' && 'value' in cell ? cell.value : cell;

describe('buildAccountExportSheets (UC 4.1 bước 6, H05)', () => {
  const [sheet] = buildAccountExportSheets(
    {
      companyName: 'Hoàn Long',
      exportedAt: '2027-01-05T02:15:00.000Z',
      exportedBy: 'Kế toán',
      rows: [makeAccount({ isOwn: true, isPostable: false })],
    },
    t,
  );
  const rows = (sheet?.data ?? []).map((row) => row.map(getText));

  it('heads the file with the company, the time and who exported, in Vietnam time', () => {
    expect(rows.slice(0, 3)).toEqual([
      ['Pháp nhân', 'Hoàn Long'],
      ['Ngày giờ xuất', '05/01/2027 09:15'],
      ['Người xuất', 'Kế toán'],
    ]);
  });

  it('writes the columns the tree shows, one row per account', () => {
    expect(rows.slice(4)).toEqual([
      [
        'Số hiệu',
        'Tên tài khoản',
        'Cấp',
        'Loại tài khoản',
        'Tính chất số dư',
        'Được hạch toán',
        'Chiều theo dõi',
        'Mức kiểm soát lập tay',
        'Trạng thái',
        'Riêng',
      ],
      [
        '6417',
        'Chi phí dịch vụ mua ngoài',
        2,
        'Chi phí',
        'Dư Nợ',
        'Không',
        'Phòng ban, Hạng mục chi phí',
        'Nhạy cảm',
        'Đang dùng',
        'Có',
      ],
    ]);
  });

  it('US-20 H01, H02 a typed text that starts like a formula gets an apostrophe (QT-89 p)', () => {
    const [typed] = buildAccountExportSheets(
      {
        companyName: '=Hoàn Long',
        exportedAt: '2027-01-05T02:15:00.000Z',
        exportedBy: '@ke.toan',
        rows: [makeAccount({ code: '64171', name: '=SUM(A1)' })],
      },
      t,
    );
    const texts = (typed?.data ?? []).map((row) => row.map(getText));

    expect(texts[0]).toEqual(['Pháp nhân', "'=Hoàn Long"]);
    expect(texts[2]).toEqual(['Người xuất', "'@ke.toan"]);
    expect(texts[5]?.slice(0, 2)).toEqual(['64171', "'=SUM(A1)"]);
  });

  it('names the file by the day', () => {
    expect(getAccountExportFileName('2027-01-05', t)).toBe('he-thong-tai-khoan-2027-01-05.xlsx');
  });
});
