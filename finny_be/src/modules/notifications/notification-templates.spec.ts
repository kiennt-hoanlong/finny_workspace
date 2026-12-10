import { ENotificationKind } from './notification-kinds';
import {
  composeStoredMail,
  composeTemporaryPasswordMail,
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
    expect(composeTemporaryPasswordMail('Xk7m2Qp9', AT)).toEqual({
      subject: 'Finny: mật khẩu tạm',
      text: 'Mật khẩu tạm của bạn là Xk7m2Qp9, dùng được đến 09:15 05/01/2027. Hãy đăng nhập và đổi mật khẩu trước giờ đó',
    });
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
});
