import { EApprovalTargetType, EControlSettingKey } from '@finny/shared';

import { createI18n } from '@/i18n';

import { formatApprovalChange, formatApprovalTarget } from './format';

const t = createI18n('vi').getFixedT('vi', 'approval');

describe('approval target names (FIN-21 4.9 bước 5)', () => {
  it.each(['vi', 'en'] as const)('H27: every target type has a %s name', (locale) => {
    const i18n = createI18n(locale);
    const missing = Object.values(EApprovalTargetType).filter(
      (type) => !i18n.exists(`target.${type}`, { ns: 'approval' }),
    );

    expect(missing).toEqual([]);
  });

  it.each(['vi', 'en'] as const)('H27: every control parameter has a %s change name', (locale) => {
    const i18n = createI18n(locale);
    const missing = [
      EControlSettingKey.PeriodLockDeadlineDay,
      EControlSettingKey.FsIssueDeadlineDays,
    ].filter((key) => !i18n.exists(`changeField.${key}`, { ns: 'approval' }));

    expect(missing).toEqual([]);
  });

  it('names a control setting by its own name in each language, not the label sent', () => {
    const request = {
      targetType: EApprovalTargetType.ControlSetting,
      targetLabel: 'Hạn khóa kỳ',
      targetId: `company-1:${EControlSettingKey.PeriodLockDeadlineDay}`,
    };
    const tEn = createI18n('en').getFixedT('en', 'approval');

    expect([formatApprovalTarget(request, t), formatApprovalTarget(request, tEn)]).toEqual([
      'Tham số kiểm soát Hạn khóa kỳ',
      'Control parameter Period lock deadline',
    ]);
  });

  it('names a cash source by the label sent', () => {
    expect(
      formatApprovalTarget(
        { targetType: EApprovalTargetType.CashSource, targetLabel: 'VCB-HL', targetId: 'cs-1' },
        t,
      ),
    ).toBe('Nguồn tiền VCB-HL');
  });
});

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
