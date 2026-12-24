import { createI18n } from '@/i18n';
import { makeMisaAccount, makeMisaTarget } from '@/test-utils';

import {
  buildMisaAccountExportSheets,
  getMisaAccountExportFileName,
} from './misa-account-export-workbook';

const t = createI18n('vi').getFixedT('vi', 'misaAccount');

const getText = (cell: unknown): unknown =>
  cell !== null && typeof cell === 'object' && 'value' in cell ? cell.value : cell;

describe('buildMisaAccountExportSheets (UC 4.6 bước 5)', () => {
  const [sheet] = buildMisaAccountExportSheets(
    {
      companyName: 'Hoàn Long',
      exportedAt: '2026-12-31T23:30:00.000Z',
      exportedBy: 'Kế toán trưởng',
      rows: [
        makeMisaAccount(),
        makeMisaAccount({
          code: '3385',
          name: 'Bảo hiểm thất nghiệp',
          finnyAccount: makeMisaTarget('3386', '=SUM(A1)'),
          editedBy: { id: 'u-1', name: 'Kế toán' },
          editedAt: '2026-12-31T23:30:00.000Z',
        }),
      ],
    },
    t,
  );
  const rows = (sheet?.data ?? []).map((row) => row.map(getText));

  it('H12, E22 heads the file with the company, the time in Vietnam and who exported', () => {
    expect(rows.slice(0, 3)).toEqual([
      ['Pháp nhân', 'Hoàn Long'],
      ['Ngày giờ xuất', '01/01/2027 06:30'],
      ['Người xuất', 'Kế toán trưởng'],
    ]);
  });

  it('H12, H13, E41 writes the six columns, a formula in a name made harmless', () => {
    expect(rows.slice(4)).toEqual([
      [
        'Tài khoản MISA cũ',
        'Tên tài khoản MISA cũ',
        'Tài khoản Finny',
        'Tên tài khoản Finny',
        'Người sửa',
        'Thời điểm sửa',
      ],
      ['5118', 'Doanh thu khác', 'Chưa có tài khoản Finny', undefined, undefined, undefined],
      ['3385', 'Bảo hiểm thất nghiệp', '3386', "'=SUM(A1)", 'Kế toán', '01/01/2027 06:30'],
    ]);
  });

  it('names the file by the day', () => {
    expect(getMisaAccountExportFileName('2027-01-05', t)).toBe(
      'bang-tra-tai-khoan-misa-cu-2027-01-05.xlsx',
    );
  });
});
