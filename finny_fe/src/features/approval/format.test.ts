import { EApprovalTargetType, EControlSettingKey } from '@finny/shared';

import { createI18n } from '@/i18n';

import { composeApprovalTargetPath } from './config';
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

describe('the two kinds of FIN-02 UC 4.4 and 4.3 3c', () => {
  it('names the period to reopen as the screen writes it', () => {
    expect(
      formatApprovalTarget(
        {
          targetType: EApprovalTargetType.AccountingPeriod,
          targetLabel: '2027-12',
          targetId: 'p-1',
        },
        t,
      ),
    ).toBe('Kỳ 12/2027');
  });

  it('names the year whose issue date changes', () => {
    expect(
      formatApprovalTarget(
        { targetType: EApprovalTargetType.FiscalYear, targetLabel: '2027', targetId: 'y-1' },
        t,
      ),
    ).toBe('Năm tài chính 2027');
  });

  it('writes the reopening of a period as its status before and after', () => {
    expect(formatApprovalChange({ field: 'status', before: 'LOCKED', after: 'OPEN' }, t)).toBe(
      'Trạng thái: Đã khóa → Đang mở',
    );
  });

  it('keeps a period label the backend already wrote', () => {
    expect(
      formatApprovalTarget(
        {
          targetType: EApprovalTargetType.AccountingPeriod,
          targetLabel: '03/2026',
          targetId: 'p-1',
        },
        t,
      ),
    ).toBe('Kỳ 03/2026');
  });

  it('writes the old and new issue date as days', () => {
    expect(
      formatApprovalChange({ field: 'fsIssuedOn', before: '2028-03-28', after: '2028-04-05' }, t),
    ).toBe('Ngày phát hành báo cáo tài chính năm: 28/03/2028 → 05/04/2028');
  });

  it('writes the old and new statements file by name', () => {
    expect(
      formatApprovalChange(
        { field: 'fsFile', before: 'bctc-2027.pdf', after: 'bctc-2027-v2.pdf' },
        t,
      ),
    ).toBe('Tệp báo cáo tài chính đã nộp: bctc-2027.pdf → bctc-2027-v2.pdf');
  });
});

describe('"Mở bản ghi đích" of the two kinds of FIN-02', () => {
  it('opens the list of years, on the year whose issue date changes', () => {
    expect(composeApprovalTargetPath(EApprovalTargetType.FiscalYear, 'y-2027')).toBe(
      '/catalogs/fiscal-years?year=y-2027',
    );
  });

  it('opens the list of years for a period: its year is not in the request', () => {
    expect(composeApprovalTargetPath(EApprovalTargetType.AccountingPeriod, 'p-1')).toBe(
      '/catalogs/fiscal-years',
    );
  });
});
