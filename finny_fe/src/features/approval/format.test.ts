import { createI18n } from '@/i18n';

import { formatApprovalChange } from './format';

const t = createI18n('vi').getFixedT('vi', 'approval');

describe('formatApprovalChange (Bảng 4.9b row 4)', () => {
  it('writes a new value alone, a kind by its name', () => {
    expect(formatApprovalChange({ field: 'kind', before: null, after: 'BANK' }, t)).toBe(
      'Loại nguồn: Ngân hàng',
    );
  });

  it('writes the value before and after, a status by its name', () => {
    expect(formatApprovalChange({ field: 'status', before: 'ACTIVE', after: 'INACTIVE' }, t)).toBe(
      'Trạng thái: Đang dùng → Ngừng dùng',
    );
  });

  it('writes an amount with its dots', () => {
    expect(
      formatApprovalChange({ field: 'maxCashBalance', before: null, after: '50000000' }, t),
    ).toBe('Mức tồn quỹ tối đa: 50.000.000');
  });
});
