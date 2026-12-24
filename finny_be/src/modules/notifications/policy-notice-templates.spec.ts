import { EAccountingPolicyKey, EControlSettingKey } from '@finny/shared';
import { ENotificationKind } from './notification-kinds';
import { composeStoredMail } from './notification-templates';
import { describeControlChange } from './policy-notice-templates';

// 09:00 12/01/2027 in Vietnam.
const AT = '2027-01-12T02:00:00.000Z';

describe('notices of accounting policies and control settings (FIN-02 Bảng 3.1)', () => {
  it('H14: tells the CEO a policy left the value by law, without the reason (dòng 24)', () => {
    expect(
      composeStoredMail(ENotificationKind.PolicyChangedControl, {
        actor: 'Nguyễn Văn A (Kế toán trưởng)',
        at: AT,
        policyKey: EAccountingPolicyKey.FixedAssetThreshold,
        year: 2027,
        companyName: 'Hoàn Long',
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text: 'Nguyễn Văn A (Kế toán trưởng) vừa đổi lựa chọn chính sách Ngưỡng ghi nhận tài sản cố định năm 2027 của Hoàn Long sang giá trị khác giá trị nạp sẵn lúc 09:00 12/01/2027. Mở Finny để xem lý do. Hãy xem lại nếu việc này không theo chỉ đạo',
    });
  });

  it('H21: tells the CEO a parameter changed at once, before and after (dòng 8)', () => {
    expect(
      composeStoredMail(ENotificationKind.ControlSettingChangedControl, {
        actor: 'Nguyễn Văn A (Kế toán trưởng)',
        at: AT,
        settingKey: EControlSettingKey.PeriodLockDeadlineDay,
        companyName: 'Mindra',
        before: 20,
        after: 15,
      }).text,
    ).toBe(
      'Nguyễn Văn A (Kế toán trưởng) vừa đổi tham số kiểm soát Hạn khóa kỳ của Mindra từ ngày 20 sang ngày 15 lúc 09:00 12/01/2027. Mở Finny để xem lý do. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
  });

  it('H26: the filing deadline is counted in days', () => {
    expect(
      composeStoredMail(ENotificationKind.ControlSettingChangedControl, {
        actor: 'A (Kế toán trưởng)',
        at: AT,
        settingKey: EControlSettingKey.FsIssueDeadlineDays,
        companyName: 'Hoàn Long',
        before: 90,
        after: 60,
      }).text,
    ).toContain(
      'Hạn điền ngày phát hành báo cáo tài chính năm của Hoàn Long từ 90 ngày sang 60 ngày',
    );
  });

  it('H31, H32: tells every CEO and chief accountant a CEO option changed (dòng 14)', () => {
    const notice = { actor: 'Trần B (Tổng giám đốc)', at: AT, companyName: 'Mindra' };
    expect(
      composeStoredMail(ENotificationKind.CeoOptionChangedControl, {
        ...notice,
        settingKey: EControlSettingKey.ReminderIntervalDays,
        before: 5,
        after: 3,
      }).text,
    ).toBe(
      'Trần B (Tổng giám đốc) vừa đổi Số ngày nhắc lại của Mindra từ 5 ngày sang 3 ngày lúc 09:00 12/01/2027',
    );
    expect(
      composeStoredMail(ENotificationKind.CeoOptionChangedControl, {
        ...notice,
        settingKey: EControlSettingKey.CeoConfirmsThresholdChange,
        before: 1,
        after: 0,
      }).text,
    ).toBe(
      'Trần B (Tổng giám đốc) vừa đổi Tổng giám đốc xác nhận khi đổi ngưỡng của Mindra từ Bật sang Tắt lúc 09:00 12/01/2027',
    );
  });

  it('H65: tells the CEO an account was unlocked, the regulation by its company only (dòng 10)', () => {
    const unlocked = { actor: 'Nguyễn Văn A (Kế toán trưởng)', at: AT };
    expect(
      composeStoredMail(ENotificationKind.AccountPostingUnlockedControl, {
        ...unlocked,
        accountCode: '136',
        isShared: true,
        regulationCompanyName: 'Hoàn Long',
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text: 'Nguyễn Văn A (Kế toán trưởng) vừa bỏ Khóa ghi sổ của tài khoản dùng chung 136 lúc 09:00 12/01/2027, căn cứ một quy chế hạch toán kế toán của Hoàn Long. Mở Finny để xem quy chế. Hãy xem lại nếu việc này không theo chỉ đạo',
    });
    expect(
      composeStoredMail(ENotificationKind.AccountPostingUnlockedControl, {
        ...unlocked,
        accountCode: '64171',
        isShared: false,
        regulationCompanyName: 'Mindra',
      }).text,
    ).toContain('Khóa ghi sổ của tài khoản 64171 lúc');
  });

  it.each(['01/2027/QC-HL', null])(
    'issue #30: a notice recorded before with the number %p no longer quotes it',
    (regulationNo) => {
      expect(
        composeStoredMail(ENotificationKind.AccountPostingUnlockedControl, {
          actor: 'A (Kế toán trưởng)',
          at: AT,
          accountCode: '136',
          isShared: true,
          regulationNo,
          regulationCompanyName: 'Hoàn Long',
        }).text,
      ).toBe(
        'A (Kế toán trưởng) vừa bỏ Khóa ghi sổ của tài khoản dùng chung 136 lúc 09:00 12/01/2027, căn cứ một quy chế hạch toán kế toán của Hoàn Long. Mở Finny để xem quy chế. Hãy xem lại nếu việc này không theo chỉ đạo',
      );
    },
  );

  it('US-08 H07: tells every CEO the retention of a voucher type changed (dòng 25)', () => {
    expect(
      composeStoredMail(ENotificationKind.VoucherRetentionChangedControl, {
        actor: 'Nguyễn Văn A (Kế toán trưởng)',
        at: AT,
        voucherTypeName: 'Phiếu thu',
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text: 'Nguyễn Văn A (Kế toán trưởng) vừa đổi thời hạn lưu trữ của loại chứng từ Phiếu thu lúc 09:00 12/01/2027. Mở Finny để xem thời hạn mới. Hãy xem lại nếu việc này không theo chỉ đạo',
    });
  });

  it('H22: a parameter waiting for the CEO is named with its values (FIN-21 dòng 1)', () => {
    expect(describeControlChange(EControlSettingKey.PeriodLockDeadlineDay, 20, 15)).toBe(
      'từ ngày 20 sang ngày 15',
    );
  });
});
