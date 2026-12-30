import { ENotificationKind } from './notification-kinds';
import { composeStoredMail, findStoredAddress } from './notification-templates';

// 09:15 05/01/2027 in Viet Nam.
const AT = '2027-01-05T02:15:00.000Z';

describe('employee notices (FIN-01 Bảng 3.3a, 3.3d)', () => {
  it('tells the owner a payroll account changed, the number masked, at each address (QT-44.8)', () => {
    const payload = {
      change: 'CHANGED' as const,
      employeeCode: 'NV012',
      companyName: 'Mindra',
      bankName: 'Techcombank',
      accountNo: '*********6543',
      holder: 'TRUONG BO PHAN QC',
      at: AT,
      sendTo: 'qc-old@mindra.vn',
    };

    expect(composeStoredMail(ENotificationKind.PayrollAccountChanged, payload)).toEqual({
      subject: 'Finny: tài khoản nhận lương',
      text: 'Tài khoản nhận lương của hồ sơ NV012 tại Mindra vừa được đổi thành Techcombank, số *********6543, chủ tài khoản TRUONG BO PHAN QC, lúc 09:15 05/01/2027. Nếu thông tin này không đúng, hãy mở Hồ sơ của tôi để gửi đề nghị đổi lại, và báo ngay Tổng giám đốc',
    });
    expect(findStoredAddress(ENotificationKind.PayrollAccountChanged, payload)).toBe(
      'qc-old@mindra.vn',
    );
  });

  it('says "đặt là" for the first account and has no account for a removal', () => {
    const base = {
      employeeCode: 'NV012',
      companyName: 'Mindra',
      bankName: 'Vietcombank',
      accountNo: '*********6543',
      holder: 'TRUONG BO PHAN QC',
      at: AT,
      sendTo: 'qc@mindra.vn',
    };

    expect(
      composeStoredMail(ENotificationKind.PayrollAccountChanged, { ...base, change: 'SET' }).text,
    ).toBe(
      'Tài khoản nhận lương của hồ sơ NV012 tại Mindra vừa được đặt là Vietcombank, số *********6543, chủ tài khoản TRUONG BO PHAN QC, lúc 09:15 05/01/2027. Nếu thông tin này không đúng, hãy mở Hồ sơ của tôi để gửi đề nghị đổi lại, và báo ngay Tổng giám đốc',
    );
    expect(
      composeStoredMail(ENotificationKind.PayrollAccountChanged, {
        ...base,
        change: 'REMOVED',
        bankName: null,
        accountNo: null,
        holder: null,
      }).text,
    ).toBe(
      'Tài khoản nhận lương của hồ sơ NV012 tại Mindra vừa được bỏ lúc 09:15 05/01/2027. Nếu thông tin này không đúng, hãy mở Hồ sơ của tôi để gửi đề nghị đổi lại, và báo ngay Tổng giám đốc',
    );
  });

  it('tells the linked user about a resignation date, and about its cancellation (QT-23.1a b)', () => {
    const recorded = {
      isCancelled: false,
      employeeCode: 'NV012',
      companyName: 'Mindra',
      lastDay: '2027-01-20',
      at: AT,
    };

    expect(composeStoredMail(ENotificationKind.ResignationRecorded, recorded)).toEqual({
      subject: 'Finny: hồ sơ nhân viên của bạn',
      text: 'Hồ sơ nhân viên NV012 tại Mindra vừa được ghi nghỉ việc, ngày làm việc cuối cùng 20/01/2027. Tài khoản sẽ bị khóa lúc 00:00 21/01/2027 nếu bạn không còn làm ở công ty nào khác. Nếu không đúng, hãy báo ngay Tổng giám đốc',
    });
    expect(
      composeStoredMail(ENotificationKind.ResignationRecorded, { ...recorded, isCancelled: true })
        .text,
    ).toBe('Ngày nghỉ việc trên hồ sơ NV012 tại Mindra vừa được hủy lúc 09:15 05/01/2027');
  });

  it('tells the director about a resignation of a key person or of oneself (Bảng 3.3a)', () => {
    expect(
      composeStoredMail(ENotificationKind.ResignationControl, {
        actor: 'Trưởng bộ phận nhân sự',
        employeeCode: 'NV012',
        employeeName: 'Trưởng bộ phận QC',
        companyName: 'Mindra',
        lastDay: '2027-01-20',
        at: AT,
      }).text,
    ).toBe(
      'Trưởng bộ phận nhân sự vừa ghi nghỉ việc cho NV012 Trưởng bộ phận QC tại Mindra, ngày làm việc cuối cùng 20/01/2027, lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
  });

  it('asks the accountants to recover an advance, without its amount (Bảng 3.3c, QT-23.3)', () => {
    expect(
      composeStoredMail(ENotificationKind.LeaverAdvance, {
        employeeCode: 'NV012',
        employeeName: 'Trưởng bộ phận QC',
        lastDay: '2027-01-20',
      }).text,
    ).toBe(
      'NV012 Trưởng bộ phận QC nghỉ việc, ngày làm việc cuối cùng 20/01/2027, còn khoản tạm ứng chưa hoàn. Hãy thu hồi trước khi trả lương cuối. Hãy xem số dư tạm ứng ở sổ chi tiết theo đối tượng',
    );
  });

  it('asks the administrators to unlock after a mistaken date (Bảng 3.3c, QT-23.4a d)', () => {
    expect(
      composeStoredMail(ENotificationKind.ResignationMistaken, {
        employeeName: 'Trưởng bộ phận QC',
        lastDay: '2027-10-15',
      }).text,
    ).toBe(
      'Ngày nghỉ việc 15/10/2027 của Trưởng bộ phận QC bị ghi nhầm và đã được bỏ. Hãy mở khóa tài khoản và gán lại vai trò nếu đã gỡ',
    );
  });

  it('tells the director an approved account pays another record too (QT-44.7b)', () => {
    expect(
      composeStoredMail(ENotificationKind.PayrollAccountDuplicateControl, {
        actor: 'Trưởng bộ phận nhân sự',
        accountNo: '*********6543',
        employeeCode: 'NV012',
        employeeName: 'Trưởng bộ phận QC',
        companyName: 'Mindra',
        otherCode: 'NV004',
        at: AT,
      }).text,
    ).toBe(
      'Trưởng bộ phận nhân sự vừa xác nhận tài khoản nhận lương số *********6543 cho NV012 Trưởng bộ phận QC tại Mindra, số này đang là tài khoản nhận lương của NV004, lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
  });

  it('tells a director a company lost its last administrator or director (QT-43.2c)', () => {
    expect(
      composeStoredMail(ENotificationKind.CompanyLostLastHolderControl, {
        personName: 'Trưởng bộ phận QC',
        lost: 'ADMINISTRATOR',
        companyNames: ['Mindra'],
      }).text,
    ).toBe(
      'Trưởng bộ phận QC đã nghỉ việc nên Mindra không còn quản trị viên đang hoạt động. Hãy ký văn bản để đội phát triển giao quyền cho người thay',
    );
    expect(
      composeStoredMail(ENotificationKind.CompanyLostLastHolderControl, {
        personName: 'Giám đốc Mindra',
        lost: 'CEO',
        companyNames: ['Hoàn Long', 'Mindra'],
      }).text,
    ).toBe(
      'Giám đốc Mindra đã nghỉ việc nên Hoàn Long, Mindra không còn Tổng giám đốc đang hoạt động. Hãy ký văn bản để đội phát triển giao quyền cho người thay',
    );
  });

  it('gives the reason of a lock caused by a resignation (Bảng 3.3d)', () => {
    expect(
      composeStoredMail(ENotificationKind.AccountLocked, {
        at: AT,
        isEmergency: false,
        lastWorkingDay: '2027-01-20',
      }).text,
    ).toBe(
      'Tài khoản Finny của bạn đã bị khóa lúc 09:15 05/01/2027 vì bạn nghỉ việc, ngày làm việc cuối cùng 20/01/2027. Nếu bạn không biết lý do, hãy liên hệ quản trị viên',
    );
  });

  it('reports a failed job to the administrators of the root company (QT-43.6a)', () => {
    expect(composeStoredMail(ENotificationKind.JobFailed, { jobName: '00:00', at: AT })).toEqual({
      subject: 'Finny: việc chạy nền bị hỏng',
      text: 'Việc 00:00 bị hỏng lúc 09:15 05/01/2027. Hãy báo đội phát triển kiểm tra và chạy lại',
    });
  });
});
