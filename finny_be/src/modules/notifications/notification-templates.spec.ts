import { ENotificationKind } from './notification-kinds';
import {
  composeStoredMail,
  composeTemporaryPasswordMail,
  findStoredAddress,
  formatDateTime,
  toMailMessage,
} from './notification-templates';

// 02:15 UTC is 09:15 in Vietnam, on the same day.
const AT = new Date('2027-01-05T02:15:00.000Z');

describe('notification templates', () => {
  it('writes times in the time of Vietnam, whatever zone the server runs in', () => {
    expect(formatDateTime(AT)).toBe('09:15 05/01/2027');
    expect(formatDateTime(new Date('2027-01-05T18:30:00.000Z'))).toBe('01:30 06/01/2027');
  });

  it('words the temporary password mail as Bảng 3.3d does', () => {
    expect(composeTemporaryPasswordMail('Xk7m2Qp9', AT, 'https://finny.hoanlong.vn/login')).toEqual(
      {
        subject: 'Finny: mật khẩu tạm',
        text: 'Mật khẩu tạm của bạn là Xk7m2Qp9, dùng được đến 09:15 05/01/2027. Hãy đăng nhập Finny tại https://finny.hoanlong.vn/login và đổi mật khẩu trước giờ đó',
      },
    );
  });

  it('names no address in the temporary password mail when none is set', () => {
    expect(composeTemporaryPasswordMail('Xk7m2Qp9', AT, null).text).toBe(
      'Mật khẩu tạm của bạn là Xk7m2Qp9, dùng được đến 09:15 05/01/2027. Hãy đăng nhập và đổi mật khẩu trước giờ đó',
    );
  });

  it('writes the login address in the temporary password mail as text, with no link or button', () => {
    const { html } = toMailMessage(
      'qc@mindra.vn',
      composeTemporaryPasswordMail('Xk7m2Qp9', AT, 'https://finny.hoanlong.vn/login'),
    );

    expect(html).toContain('Hãy đăng nhập Finny tại https://finny.hoanlong.vn/login và đổi');
    expect(html).not.toMatch(/<a|<button|Mở trong Finny/);
  });

  it('words the temporary lock mail as Bảng 3.3d does', () => {
    expect(
      composeStoredMail(ENotificationKind.TemporaryLock, {
        email: 'qc@mindra.vn',
        ip: '113.161.20.15',
        maxAttempts: 5,
        lockedAt: AT.toISOString(),
        lockedUntil: '2027-01-05T02:20:00.000Z',
      }),
    ).toEqual({
      subject: 'Finny: tài khoản bị khóa tạm',
      text: 'Tài khoản của bạn bị khóa tạm từ 09:15 05/01/2027 đến 09:20 với địa chỉ IP 113.161.20.15, sau 5 lần nhập sai mật khẩu từ địa chỉ đó. Đăng nhập từ nơi khác và phiên đang mở không bị ảnh hưởng. Nếu không phải bạn nhập, hãy báo ngay Tổng giám đốc',
    });
  });

  it.each([
    [5, 2],
    [7, 3],
    [5, 1],
  ])(
    'words the mail about %i wrong passwords from %i addresses as Bảng 3.3d does, with no link',
    (failures, addresses) => {
      expect(
        composeStoredMail(ENotificationKind.RepeatedWrongPasswords, { failures, addresses }),
      ).toEqual({
        subject: 'Finny: nhiều lần nhập sai mật khẩu',
        text: `Email đăng nhập của bạn bị nhập sai mật khẩu ${failures} lần trong 1 giờ qua, từ ${addresses} địa chỉ IP. Tài khoản không bị khóa. Nếu không phải bạn nhập, hãy báo ngay Tổng giám đốc`,
      });
    },
  );

  it('words the notices of a code change request as FIN-03 QT-24.4 and UC 4.10 4c do', () => {
    const notice = {
      oldCode: 'DT00126',
      newCode: 'DT00200',
      companyName: 'Hoàn Long',
      link: 'https://finny.example/catalogs/partners/code-changes/c-1',
    };

    expect(composeStoredMail(ENotificationKind.PartnerCodeChangeTurn, notice)).toEqual({
      subject: 'Finny: yêu cầu đổi mã chờ bạn duyệt',
      text: 'Có yêu cầu đổi mã DT00126 thành DT00200 của Hoàn Long chờ bạn duyệt: https://finny.example/catalogs/partners/code-changes/c-1',
    });
    expect(
      composeStoredMail(ENotificationKind.PartnerCodeChangeReminder, {
        ...notice,
        link: null,
        waitedDays: 10,
      }),
    ).toEqual({
      subject: 'Finny: nhắc duyệt yêu cầu đổi mã',
      text: 'Yêu cầu đổi mã DT00126 thành DT00200 đã chờ duyệt 10 ngày. Hãy duyệt hoặc từ chối',
    });
    expect(
      composeStoredMail(ENotificationKind.PartnerCodeChangeRejected, {
        ...notice,
        link: null,
        reason: 'Đối tác đã gộp vào DT00125',
      }),
    ).toEqual({
      subject: 'Finny: yêu cầu đổi mã bị từ chối',
      text: 'Yêu cầu đổi mã DT00126 thành DT00200 của Hoàn Long bị từ chối, mã giữ nguyên. Lý do: Đối tác đã gộp vào DT00125',
    });
  });

  it('words the control notices of a merge and a code change, accounts by their last digits', () => {
    const merge = {
      actorName: 'Kế toán Hoàn Long',
      mergedAt: AT.toISOString(),
      merged: { code: 'DT00131', name: 'Cty Sao Mai HN' },
      kept: { code: 'DT00125', name: 'Cty Sao Mai' },
    };

    expect(
      composeStoredMail(ENotificationKind.PartnerMergedControl, {
        ...merge,
        movedAccounts: [{ bank: 'Vietcombank', lastDigits: '7890' }],
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát, gộp đối tác',
      text:
        'Đã gộp DT00131 vào DT00125 (Cty Sao Mai). Đối tác bị gộp: Cty Sao Mai HN. ' +
        'Người xác nhận: Kế toán Hoàn Long, lúc 09:15 05/01/2027\n' +
        'Tài khoản ngân hàng chuyển sang:\nVietcombank, số cuối 7890',
    });
    expect(
      composeStoredMail(ENotificationKind.PartnerMergedControl, { ...merge, movedAccounts: [] })
        .text,
    ).not.toContain('Tài khoản');
    expect(
      composeStoredMail(ENotificationKind.PartnerCodeChangedControl, {
        actorName: 'Tổng giám đốc',
        changedAt: AT.toISOString(),
        oldCode: 'DT00126',
        newCode: 'NCC-05',
        partnerName: 'Cty Hồng Hà',
        companyName: 'Hoàn Long',
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát, đổi mã đối tác',
      text:
        'Đổi mã đối tác DT00126 thành NCC-05 (Cty Hồng Hà) có hiệu lực, theo yêu cầu ở Hoàn Long. ' +
        'Người duyệt bước cuối: Tổng giám đốc, lúc 09:15 05/01/2027',
    });
  });

  it('names a bank account by its bank and last digits (FIN-03 QT-32 c)', () => {
    const notice = {
      actorName: 'Kế toán Hoàn Long',
      changedAt: AT.toISOString(),
      partner: { code: 'NCC-04', name: 'Cty Hồng Hà' },
    };
    const techcombank = { bank: 'Techcombank', lastDigits: '4999' };
    const vietcombank = { bank: 'Vietcombank', lastDigits: '7890' };
    const wordsOf = (change: Record<string, unknown>) =>
      composeStoredMail(ENotificationKind.PartnerBankAccountControl, { ...notice, ...change }).text;
    const by = 'Người thực hiện: Kế toán Hoàn Long, lúc 09:15 05/01/2027';

    expect(
      composeStoredMail(ENotificationKind.PartnerBankAccountControl, {
        ...notice,
        added: techcombank,
        isDefaultChanged: false,
        defaultAccount: vietcombank,
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát, tài khoản ngân hàng của đối tác',
      text: `Thêm tài khoản Techcombank, số cuối 4999 cho NCC-04 (Cty Hồng Hà). ${by}`,
    });
    expect(wordsOf({ added: null, isDefaultChanged: true, defaultAccount: vietcombank })).toBe(
      `Tài khoản mặc định của NCC-04 (Cty Hồng Hà) đổi thành Vietcombank, số cuối 7890. ${by}`,
    );
    expect(wordsOf({ added: null, isDefaultChanged: true, defaultAccount: null })).toBe(
      `NCC-04 (Cty Hồng Hà) không còn tài khoản mặc định. ${by}`,
    );
  });

  it('marks a merge of differing identities apart, with a link and never the note (QT-13.7 b)', () => {
    const link = 'https://finny.example/catalogs/partners/merge-suggestions/s-1';
    const notice = {
      actorName: 'Kế toán Hoàn Long',
      mergedAt: AT.toISOString(),
      merged: { code: 'DT00131', name: 'Cty Sao Mai HN' },
      kept: { code: 'DT00125', name: 'Cty Sao Mai' },
      movedAccounts: [{ bank: 'Vietcombank', lastDigits: '7890' }],
      identityMismatch: { link },
    };

    const content = composeStoredMail(ENotificationKind.PartnerMergedControl, notice);

    expect(content).toEqual({
      subject: 'Finny: thông báo kiểm soát, gộp đối tác [LỆCH DANH TÍNH]',
      alert: `LỆCH DANH TÍNH. Có nội dung xác minh: ${link}`,
      text:
        'Đã gộp DT00131 vào DT00125 (Cty Sao Mai). Đối tác bị gộp: Cty Sao Mai HN. ' +
        'Người xác nhận: Kế toán Hoàn Long, lúc 09:15 05/01/2027\n' +
        'Tài khoản ngân hàng chuyển sang:\nVietcombank, số cuối 7890',
    });
    const message = toMailMessage('ceo@hoanlong.vn', content);
    expect(message.text.split('\n')[0]).toBe(`LỆCH DANH TÍNH. Có nội dung xác minh: ${link}`);
    expect(message.html).toBe(
      `<p style="color:red;font-weight:bold">LỆCH DANH TÍNH. Có nội dung xác minh: ${link}</p>` +
        '<p>Đã gộp DT00131 vào DT00125 (Cty Sao Mai). Đối tác bị gộp: Cty Sao Mai HN. ' +
        'Người xác nhận: Kế toán Hoàn Long, lúc 09:15 05/01/2027<br>' +
        'Tài khoản ngân hàng chuyển sang:<br>Vietcombank, số cuối 7890</p>',
    );
    expect(
      composeStoredMail(ENotificationKind.PartnerMergedControl, {
        ...notice,
        identityMismatch: { link: null },
      }).alert,
    ).toBe('LỆCH DANH TÍNH. Có nội dung xác minh');
    // A merge without the mark, and a notice stored before the mark existed, read as before.
    expect(
      composeStoredMail(ENotificationKind.PartnerMergedControl, {
        ...notice,
        identityMismatch: null,
      }),
    ).not.toHaveProperty('alert');
  });

  it('words the reminders to do the same in MISA as QT-13.7 c and QT-25 d do', () => {
    expect(
      composeStoredMail(ENotificationKind.PartnerMergeMisaReminder, {
        companyNames: ['Hoàn Long'],
        mergedCode: 'DT00131',
        keptCode: 'DT00125',
        link: 'https://finny.example/catalogs/partners/merge-suggestions/s-1',
      }),
    ).toEqual({
      subject: 'Finny: nhắc gộp đối tác bên MISA',
      text: 'Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125: https://finny.example/catalogs/partners/merge-suggestions/s-1',
    });
    expect(
      composeStoredMail(ENotificationKind.PartnerCodeChangeMisaReminder, {
        companyNames: ['Hoàn Long', 'Mindra'],
        oldCode: 'NCC-07',
        newCode: 'NCC-VE',
        link: null,
      }),
    ).toEqual({
      subject: 'Finny: nhắc đổi mã đối tác bên MISA',
      text: 'Nhớ đổi mã này bên MISA của Hoàn Long, Mindra: NCC-07 thành NCC-VE',
    });
    expect(() =>
      composeStoredMail(ENotificationKind.PartnerCodeChangeMisaReminder, {
        companyNames: [],
        oldCode: 'NCC-07',
        newCode: 'NCC-VE',
        link: null,
      }),
    ).toThrow();
  });

  it('words the control notice of a reissued temporary password as Bảng 3.3a does', () => {
    expect(
      composeStoredMail(ENotificationKind.TemporaryPasswordReissued, {
        actor: 'Quản trị viên',
        accountName: 'Trưởng bộ phận QC',
        at: AT.toISOString(),
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text: 'Quản trị viên vừa cấp lại mật khẩu tạm trên tài khoản của Trưởng bộ phận QC lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
    });
  });

  it('words the notice of a changed password as Bảng 3.3d does', () => {
    expect(composeStoredMail(ENotificationKind.PasswordChanged, { at: AT.toISOString() })).toEqual({
      subject: 'Finny: mật khẩu đã đổi',
      text: 'Mật khẩu Finny của bạn vừa được đổi lúc 09:15 05/01/2027. Nếu không phải bạn đổi, hãy báo ngay Tổng giám đốc',
    });
  });

  describe('the control notices of user administration (Bảng 3.3a)', () => {
    const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
    const change = {
      actor: 'Quản trị viên',
      accountName: 'Trưởng bộ phận QC',
      at: AT.toISOString(),
    };

    it('words a new account', () => {
      expect(
        composeStoredMail(ENotificationKind.AccountCreated, { ...change, email: 'qc@mindra.vn' }),
      ).toEqual({
        subject: CONTROL_SUBJECT,
        text: 'Quản trị viên vừa tạo tài khoản qc@mindra.vn cho Trưởng bộ phận QC lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
      });
    });

    it('words a changed email', () => {
      expect(
        composeStoredMail(ENotificationKind.EmailChangedControl, {
          ...change,
          oldEmail: 'qc@mindra.vn',
          newEmail: 'qc.moi@mindra.vn',
        }),
      ).toEqual({
        subject: CONTROL_SUBJECT,
        text: 'Quản trị viên vừa đổi email của Trưởng bộ phận QC từ qc@mindra.vn sang qc.moi@mindra.vn lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
      });
    });

    it('words a manual lock and an unlock', () => {
      expect(composeStoredMail(ENotificationKind.AccountLockedControl, change)).toEqual({
        subject: CONTROL_SUBJECT,
        text: 'Quản trị viên vừa khóa tài khoản của Trưởng bộ phận QC lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
      });
      expect(composeStoredMail(ENotificationKind.AccountUnlockedControl, change).text).toBe(
        'Quản trị viên vừa mở khóa tài khoản của Trưởng bộ phận QC lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
      );
    });

    it('words an unlock by the administration command, with who ran it and the document (QT-48b d)', () => {
      expect(
        composeStoredMail(ENotificationKind.AdminCommandControl, {
          job: 'unlock',
          runBy: 'Kỹ sư trực của đội phát triển',
          accountName: 'Trưởng bộ phận QC',
          companyNames: ['Hoàn Long', 'Mindra'],
          documentNo: '12/2027',
          documentDate: '2027-01-04',
          at: AT.toISOString(),
        }),
      ).toEqual({
        subject: CONTROL_SUBJECT,
        text: 'Đội phát triển, người chạy lệnh Kỹ sư trực của đội phát triển, vừa mở khóa tài khoản của Trưởng bộ phận QC tại Hoàn Long, Mindra theo văn bản số 12/2027 ngày 04/01/2027 lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
      });
    });

    describe('the other jobs of the administration command, as Bảng 3.3a row 19 words them', () => {
      const command = {
        runBy: 'Kỹ sư trực của đội phát triển',
        accountName: 'Trưởng bộ phận chiến lược',
        companyNames: ['Mindra'],
        documentNo: '12/2027',
        documentDate: '2027-01-04',
        at: AT.toISOString(),
      };
      const textOf = (payload: Record<string, unknown>): string =>
        composeStoredMail(ENotificationKind.AdminCommandControl, { ...command, ...payload }).text;

      it('words a reissued temporary password (US-18 H09)', () => {
        expect(textOf({ job: 'reissue-password', accountName: 'Trưởng bộ phận QC' })).toBe(
          'Đội phát triển, người chạy lệnh Kỹ sư trực của đội phát triển, vừa cấp lại mật khẩu tạm cho Trưởng bộ phận QC tại Mindra theo văn bản số 12/2027 ngày 04/01/2027 lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
        );
      });

      it('words the director role given, under the name the notice gives it (US-18 H02, H07)', () => {
        expect(textOf({ job: 'assign-ceo', roleName: 'Tổng giám đốc' })).toBe(
          'Đội phát triển, người chạy lệnh Kỹ sư trực của đội phát triển, vừa gán vai trò Tổng giám đốc cho Trưởng bộ phận chiến lược tại Mindra theo văn bản số 12/2027 ngày 04/01/2027 lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
        );
        expect(
          textOf({
            job: 'assign-ceo',
            roleName: 'Giám đốc điều hành (Tổng giám đốc)',
            companyNames: ['Hoàn Long', 'Mindra'],
          }),
        ).toContain(
          'vừa gán vai trò Giám đốc điều hành (Tổng giám đốc) cho Trưởng bộ phận chiến lược tại Hoàn Long, Mindra theo',
        );
      });
    });

    it('words a removed temporary lock and a changed name of a director', () => {
      expect(composeStoredMail(ENotificationKind.TemporaryLockRemovedControl, change).text).toBe(
        'Quản trị viên vừa gỡ khóa tạm trên tài khoản của Trưởng bộ phận QC lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
      );
      expect(
        composeStoredMail(ENotificationKind.NameChangedControl, {
          ...change,
          newName: 'Trưởng phòng QC',
        }),
      ).toEqual({
        subject: CONTROL_SUBJECT,
        text: 'Quản trị viên vừa đổi họ tên của Trưởng bộ phận QC thành Trưởng phòng QC lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
      });
    });

    it('words an emergency lock, with the second sentence only when a company lost its last administrator', () => {
      const lock = { ...change, actor: 'Tổng giám đốc Hoàn Long' };

      expect(
        composeStoredMail(ENotificationKind.EmergencyLockControl, {
          ...lock,
          companiesWithoutAdministrator: ['Mindra'],
        }),
      ).toEqual({
        subject: CONTROL_SUBJECT,
        text: 'Tổng giám đốc Hoàn Long vừa khóa khẩn tài khoản quản trị viên Trưởng bộ phận QC lúc 09:15 05/01/2027. Mindra không còn quản trị viên đang hoạt động. Hãy ký văn bản giao quyền quản trị nếu cần người thay',
      });
      expect(
        composeStoredMail(ENotificationKind.EmergencyLockControl, {
          ...lock,
          companiesWithoutAdministrator: ['Hoàn Long', 'Mindra'],
        }).text,
      ).toContain('05/01/2027. Hoàn Long, Mindra không còn quản trị viên đang hoạt động. Hãy ký');
      expect(
        composeStoredMail(ENotificationKind.EmergencyLockControl, {
          ...lock,
          companiesWithoutAdministrator: [],
        }).text,
      ).toBe(
        'Tổng giám đốc Hoàn Long vừa khóa khẩn tài khoản quản trị viên Trưởng bộ phận QC lúc 09:15 05/01/2027. Hãy ký văn bản giao quyền quản trị nếu cần người thay',
      );
    });
  });

  describe('the security mails of user administration (Bảng 3.3d)', () => {
    const emailChange = {
      oldEmail: 'qc@mindra.vn',
      newEmail: 'qc.moi@mindra.vn',
      at: AT.toISOString(),
      sendTo: 'qc@mindra.vn',
    };

    it('words a changed email, and sends it to the address the notice names', () => {
      expect(composeStoredMail(ENotificationKind.EmailChanged, emailChange)).toEqual({
        subject: 'Finny: email đăng nhập đã đổi',
        text: 'Quản trị viên vừa đổi email đăng nhập Finny của bạn từ qc@mindra.vn sang qc.moi@mindra.vn lúc 09:15 05/01/2027. Nếu bạn không yêu cầu việc này, hãy báo ngay Tổng giám đốc',
      });
      expect(findStoredAddress(ENotificationKind.EmailChanged, emailChange)).toBe('qc@mindra.vn');
      expect(
        findStoredAddress(ENotificationKind.AccountLocked, { at: AT.toISOString() }),
      ).toBeNull();
    });

    it('words a locked account, by hand and by an emergency lock', () => {
      const at = AT.toISOString();

      expect(
        composeStoredMail(ENotificationKind.AccountLocked, { at, isEmergency: false }),
      ).toEqual({
        subject: 'Finny: tài khoản đã khóa',
        text: 'Tài khoản Finny của bạn đã bị khóa lúc 09:15 05/01/2027. Nếu bạn không biết lý do, hãy liên hệ quản trị viên',
      });
      expect(
        composeStoredMail(ENotificationKind.AccountLocked, { at, isEmergency: true }).text,
      ).toBe(
        'Tài khoản Finny của bạn đã bị Tổng giám đốc khóa khẩn lúc 09:15 05/01/2027. Nếu bạn không biết lý do, hãy liên hệ quản trị viên',
      );
    });
  });

  it('words the control notice of a changed manual control level as Bảng 3.1 row 9 (H10)', () => {
    const notice = {
      actor: 'Nguyễn Văn A',
      actorRole: 'Kế toán trưởng',
      at: AT.toISOString(),
      accountCode: '1388',
      isShared: true,
      before: 'SENSITIVE',
      after: 'BLOCKED',
      raisedCodes: [],
      otherCompanyCount: 0,
    };

    expect(composeStoredMail(ENotificationKind.AccountControlLevelChanged, notice)).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text:
        'Nguyễn Văn A (Kế toán trưởng) vừa đổi mức kiểm soát lập tay của tài khoản dùng chung 1388 ' +
        'từ Nhạy cảm sang Chặn lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
    });
    expect(
      composeStoredMail(ENotificationKind.AccountControlLevelChanged, {
        ...notice,
        accountCode: '64171',
        isShared: false,
      }).text,
    ).toContain('của tài khoản 64171 từ');
  });

  it('H18 names the children raised with the account, in one notice (issue #5)', () => {
    expect(
      composeStoredMail(ENotificationKind.AccountControlLevelChanged, {
        actor: 'Nguyễn Văn A',
        actorRole: 'Kế toán trưởng',
        at: AT.toISOString(),
        accountCode: '6417',
        isShared: true,
        before: 'FREE',
        after: 'BLOCKED',
        raisedCodes: ['64171', '64172'],
        otherCompanyCount: 0,
      }).text,
    ).toBe(
      'Nguyễn Văn A (Kế toán trưởng) vừa đổi mức kiểm soát lập tay của tài khoản dùng chung 6417 ' +
        'từ Tự do sang Chặn, kèm 2 tài khoản con nâng theo: 64171, 64172, lúc 09:15 05/01/2027. ' +
        'Hãy xem lại nếu việc này không theo chỉ đạo',
    );
  });

  it('H20 counts the raised own accounts of another company, never names them (issue #14)', () => {
    const notice = {
      actor: 'Nguyễn Văn A',
      actorRole: 'Kế toán trưởng',
      at: AT.toISOString(),
      accountCode: '1388',
      isShared: true,
      before: 'SENSITIVE',
      after: 'BLOCKED',
      raisedCodes: ['13881'],
      otherCompanyCount: 1,
    };

    expect(composeStoredMail(ENotificationKind.AccountControlLevelChanged, notice).text).toBe(
      'Nguyễn Văn A (Kế toán trưởng) vừa đổi mức kiểm soát lập tay của tài khoản dùng chung 1388 ' +
        'từ Nhạy cảm sang Chặn, kèm 2 tài khoản con nâng theo: 13881 và 1 tài khoản của pháp nhân ' +
        'khác, lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
    expect(
      composeStoredMail(ENotificationKind.AccountControlLevelChanged, {
        ...notice,
        raisedCodes: [],
        otherCompanyCount: 2,
      }).text,
    ).toContain('kèm 2 tài khoản con nâng theo: 2 tài khoản của pháp nhân khác, lúc');
  });

  it('words the first issue date of the annual statements as Bảng 3.1 row 26 (H09)', () => {
    expect(
      composeStoredMail(ENotificationKind.FsIssuedOnFilledControl, {
        actor: 'Kế toán',
        at: AT.toISOString(),
        year: 2027,
        companyName: 'Hoàn Long',
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text:
        'Kế toán vừa điền ngày phát hành báo cáo tài chính năm 2027 của Hoàn Long lúc ' +
        '09:15 05/01/2027. Từ nay bút toán đã ghi sổ của năm này không sửa, không hủy được. ' +
        'Mở Finny để xem',
    });
  });

  it('never composes a temporary password mail from what is stored', () => {
    expect(() =>
      composeStoredMail(ENotificationKind.TemporaryPassword, { note: 'Đã gửi mật khẩu tạm' }),
    ).toThrow('cannot be sent from what is stored');
  });

  it('refuses a stored notice that does not fit its kind', () => {
    expect(() =>
      composeStoredMail(ENotificationKind.TemporaryLock, { email: 'qc@mindra.vn' }),
    ).toThrow();
  });

  it('escapes what goes into the HTML part', () => {
    const message = toMailMessage('qc@mindra.vn', {
      subject: 'Finny',
      text: 'Tài khoản của <b>"QC" & co</b>',
    });

    expect(message.html).toBe('<p>Tài khoản của &lt;b&gt;&quot;QC&quot; &amp; co&lt;/b&gt;</p>');
    expect(message.text).toBe('Tài khoản của <b>"QC" & co</b>');
  });

  it('asks the administrators for the Manager role of a new head (Bảng 3.3c, H74)', () => {
    expect(
      composeStoredMail(ENotificationKind.DepartmentHeadWithoutRole, {
        actor: 'Trưởng bộ phận nhân sự',
        headName: 'Trưởng bộ phận QC',
        departmentName: 'Bộ phận QC',
        companyName: 'Mindra',
      }),
    ).toEqual({
      subject: 'Finny: việc cần xử lý',
      text: 'Trưởng bộ phận nhân sự vừa đặt Trưởng bộ phận QC làm trưởng phòng Bộ phận QC tại Mindra. Người này chưa giữ vai trò Quản lý. Hãy gán vai trò Quản lý nếu cần',
    });
  });

  describe('the control notices of companies and departments (Bảng 3.3a)', () => {
    const CONTROL = 'Finny: thông báo kiểm soát';
    const TAIL = 'lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo';
    const at = AT.toISOString();

    it.each([
      [
        'an administrator role given to the creator of a company',
        ENotificationKind.RoleAssignedControl,
        {
          actor: 'Quản trị viên',
          accountName: 'Quản trị viên',
          roleName: 'Quản trị',
          companyName: 'Mindra',
          at,
        },
        `Quản trị viên vừa gán vai trò Quản trị cho Quản trị viên tại Mindra ${TAIL}`,
      ],
      [
        'dual roles allowed',
        ENotificationKind.DualRolesAllowedControl,
        { actor: 'Quản trị viên', companyName: 'Mindra', at },
        `Quản trị viên vừa đánh dấu Được kiêm nhiệm cho Mindra ${TAIL}`,
      ],
      [
        'an evidence file uploaded',
        ENotificationKind.DualRoleEvidenceUploadedControl,
        { actor: 'Quản trị viên', companyName: 'Mindra', fileName: 'Quyet-dinh-01.pdf', at },
        `Quản trị viên vừa tải tệp căn cứ Được kiêm nhiệm Quyet-dinh-01.pdf cho Mindra ${TAIL.replace('việc này không theo chỉ đạo', 'tệp không do Tổng giám đốc ký')}`,
      ],
      [
        'a company deactivated',
        ENotificationKind.CompanyDeactivatedControl,
        { actor: 'Quản trị viên', companyName: 'Mindra', at },
        `Quản trị viên vừa ngừng hoạt động pháp nhân Mindra ${TAIL}`,
      ],
      [
        'a company reactivated',
        ENotificationKind.CompanyReactivatedControl,
        { actor: 'Quản trị viên', companyName: 'Mindra', at },
        `Quản trị viên vừa hoạt động lại pháp nhân Mindra ${TAIL}`,
      ],
      [
        'a chief accountant set where there was none',
        ENotificationKind.CompanyOfficersChangedControl,
        {
          actor: 'Quản trị viên',
          companyName: 'Mindra',
          at,
          changes: [{ kind: 'CHIEF_ACCOUNTANT', from: null, to: 'Kế toán trưởng' }],
        },
        `Quản trị viên vừa đổi kế toán trưởng của Mindra từ trống sang Kế toán trưởng ${TAIL}`,
      ],
      [
        'both officers changed in one save',
        ENotificationKind.CompanyOfficersChangedControl,
        {
          actor: 'Quản trị viên',
          companyName: 'Mindra',
          at,
          changes: [
            { kind: 'CHIEF_ACCOUNTANT', from: 'Kế toán trưởng', to: 'Trưởng bộ phận QC' },
            { kind: 'LEGAL_REPRESENTATIVE', from: 'Giám đốc Mindra', to: null },
          ],
        },
        `Quản trị viên vừa đổi kế toán trưởng của Mindra từ Kế toán trưởng sang Trưởng bộ phận QC, đổi người đại diện theo pháp luật của Mindra từ Giám đốc Mindra sang trống ${TAIL}`,
      ],
      [
        'a department head set or changed',
        ENotificationKind.DepartmentHeadSetControl,
        {
          actor: 'Trưởng bộ phận nhân sự',
          headName: 'Trưởng bộ phận QC',
          departmentName: 'Bộ phận QC',
          companyName: 'Mindra',
          at,
        },
        `Trưởng bộ phận nhân sự vừa đặt Trưởng bộ phận QC làm trưởng phòng Bộ phận QC tại Mindra ${TAIL}`,
      ],
      [
        'a department head removed',
        ENotificationKind.DepartmentHeadRemovedControl,
        {
          actor: 'Trưởng bộ phận nhân sự',
          departmentName: 'Bộ phận QC',
          companyName: 'Mindra',
          at,
        },
        `Trưởng bộ phận nhân sự vừa bỏ trưởng phòng của Bộ phận QC tại Mindra ${TAIL}`,
      ],
      [
        'the HR mark set on a department with a head (QT-17 h, H70)',
        ENotificationKind.DepartmentHrFlagSetControl,
        {
          actor: 'Trưởng bộ phận nhân sự',
          departmentName: 'Bộ phận QC',
          companyName: 'Mindra',
          headName: 'Trưởng bộ phận QC',
          at,
        },
        `Trưởng bộ phận nhân sự vừa đặt dấu Bộ phận Nhân sự cho phòng ban Bộ phận QC tại Mindra, trưởng phòng hiện tại là Trưởng bộ phận QC, ${TAIL}`,
      ],
      [
        'the HR mark set on a department without a head (H71)',
        ENotificationKind.DepartmentHrFlagSetControl,
        {
          actor: 'Trưởng bộ phận nhân sự',
          departmentName: 'Bộ phận QC',
          companyName: 'Mindra',
          headName: null,
          at,
        },
        `Trưởng bộ phận nhân sự vừa đặt dấu Bộ phận Nhân sự cho phòng ban Bộ phận QC tại Mindra, phòng chưa có trưởng phòng, ${TAIL}`,
      ],
      [
        'the HR mark taken off a department (H71)',
        ENotificationKind.DepartmentHrFlagRemovedControl,
        {
          actor: 'Trưởng bộ phận nhân sự',
          departmentName: 'Bộ phận QC',
          companyName: 'Mindra',
          at,
        },
        `Trưởng bộ phận nhân sự vừa bỏ dấu Bộ phận Nhân sự của phòng ban Bộ phận QC tại Mindra ${TAIL}`,
      ],
    ])('words the notice of %s as Bảng 3.3a does', (_case, kind, payload, text) => {
      expect(composeStoredMail(kind, payload)).toEqual({ subject: CONTROL, text });
    });

    it('refuses an officers notice that names no change', () => {
      expect(() =>
        composeStoredMail(ENotificationKind.CompanyOfficersChangedControl, {
          actor: 'Quản trị viên',
          companyName: 'Mindra',
          at,
          changes: [],
        }),
      ).toThrow();
    });
  });
});
