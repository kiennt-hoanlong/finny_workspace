import { ENotificationKind } from './notification-kinds';
import { composeStoredMail } from './notification-templates';

// 10:00 04/01/2027 in Vietnam.
const AT = '2027-01-04T03:00:00.000Z';
const REQUEST = 'Thêm nguồn tiền VCB-HL của Hoàn Long';

describe('notices of cash sources and CEO approvals (FIN-02 Bảng 3.1, FIN-21 Bảng 3.1)', () => {
  it('tells the decider of a new request without its reason (FIN-21 dòng 1, H30)', () => {
    expect(
      composeStoredMail(ENotificationKind.ApprovalRequestedControl, {
        actor: 'Nguyễn Văn A (Kế toán trưởng)',
        at: AT,
        request: REQUEST,
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text: 'Nguyễn Văn A (Kế toán trưởng) vừa gửi yêu cầu Thêm nguồn tiền VCB-HL của Hoàn Long lúc 10:00 04/01/2027. Mở Finny để xem lý do. Hãy xác nhận hoặc từ chối',
    });
  });

  it('reminds the decider of a waiting request (FIN-21 dòng 2, H50)', () => {
    expect(
      composeStoredMail(ENotificationKind.ApprovalReminderControl, { request: REQUEST, since: AT })
        .text,
    ).toBe(
      'Yêu cầu Thêm nguồn tiền VCB-HL của Hoàn Long đang chờ Tổng giám đốc xác nhận từ ngày 04/01/2027. Hãy xác nhận hoặc từ chối',
    );
  });

  it('tells the requester the decision (FIN-21 dòng 8, H40, H41)', () => {
    const decided = { decider: 'Trần B (Tổng giám đốc)', request: REQUEST, at: AT };
    expect(
      composeStoredMail(ENotificationKind.ApprovalDecided, { ...decided, isApproved: true }).text,
    ).toBe(
      'Trần B (Tổng giám đốc) đã xác nhận yêu cầu Thêm nguồn tiền VCB-HL của Hoàn Long. Hãy mở yêu cầu để xem chi tiết',
    );
    expect(
      composeStoredMail(ENotificationKind.ApprovalDecided, { ...decided, isApproved: false }).text,
    ).toBe(
      'Trần B (Tổng giám đốc) đã từ chối yêu cầu Thêm nguồn tiền VCB-HL của Hoàn Long lúc 10:00 04/01/2027. Mở Finny để xem lý do',
    );
  });

  it('tells the CEO of a cash source edit, naming no amount (FIN-02 dòng 11, H20, H21)', () => {
    const edit = { actor: 'Nguyễn Văn A (Kế toán trưởng)', at: AT, companyName: 'Hoàn Long' };
    expect(
      composeStoredMail(ENotificationKind.CashSourceChangedControl, {
        ...edit,
        sourceCode: 'TM-HL',
        isMaxBalanceOnly: true,
      }).text,
    ).toBe(
      'Nguyễn Văn A (Kế toán trưởng) vừa đổi mức tồn quỹ tối đa của quỹ TM-HL của Hoàn Long lúc 10:00 04/01/2027. Mở Finny để xem mức mới. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
    expect(
      composeStoredMail(ENotificationKind.CashSourceChangedControl, {
        ...edit,
        sourceCode: 'VCB-HL',
        isMaxBalanceOnly: false,
      }).text,
    ).toBe(
      'Nguyễn Văn A (Kế toán trưởng) vừa sửa nguồn tiền VCB-HL của Hoàn Long lúc 10:00 04/01/2027. Mở Finny để xem thay đổi. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
  });

  it('tells a new custodian, with the last sentence for one who cannot see FIN-02 (dòng 20, H40, H42)', () => {
    const assigned = { sourceCode: 'TM-HL', companyName: 'Hoàn Long', fromDay: '2027-01-05' };
    expect(
      composeStoredMail(ENotificationKind.CashSourceCustodianAssigned, {
        ...assigned,
        canViewCatalog: true,
      }).text,
    ).toBe(
      'Bạn được giao giữ quỹ TM-HL của Hoàn Long từ 05/01/2027. Hãy mở Finny để xem mức tồn quỹ tối đa',
    );
    expect(
      composeStoredMail(ENotificationKind.CashSourceCustodianAssigned, {
        ...assigned,
        canViewCatalog: false,
      }).text,
    ).toBe(
      'Bạn được giao giữ quỹ TM-HL của Hoàn Long từ 05/01/2027. Hãy hỏi Kế toán trưởng mức tồn quỹ tối đa',
    );
  });

  it('tells the former custodian to hand over (dòng 21, H42)', () => {
    expect(
      composeStoredMail(ENotificationKind.CashSourceCustodianReleased, {
        sourceCode: 'TM-HL',
        companyName: 'Hoàn Long',
        fromDay: '2027-01-05',
      }).text,
    ).toBe('Quỹ TM-HL của Hoàn Long đã giao cho người giữ quỹ mới từ 05/01/2027. Hãy bàn giao quỹ');
  });

  it('tells who asked for a custodian change that the source was stopped (dòng 28, H108)', () => {
    expect(
      composeStoredMail(ENotificationKind.CashSourceCustodianChangeExpired, {
        sourceCode: 'TM-HL',
        companyName: 'Hoàn Long',
        at: '2027-02-15T03:00:00.000Z',
      }),
    ).toEqual({
      subject: 'Finny: yêu cầu xác nhận',
      text: 'Đề nghị đổi người giữ quỹ TM-HL của Hoàn Long đã hết hiệu lực vì quỹ vừa được ngừng dùng lúc 10:00 15/02/2027. Quỹ giữ nguyên người giữ quỹ cũ',
    });
  });

  it('tells the custodian of a new maximum balance, naming no amount (dòng 22, H21)', () => {
    const changed = { sourceCode: 'TM-HL', companyName: 'Hoàn Long' };
    expect(
      composeStoredMail(ENotificationKind.CashSourceMaxBalanceChanged, {
        ...changed,
        canViewCatalog: false,
      }).text,
    ).toBe(
      'Mức tồn quỹ tối đa của quỹ TM-HL của Hoàn Long vừa được đổi. Hãy hỏi Kế toán trưởng mức mới',
    );
  });

  it('tells the administrator a custodian lost a role (FIN-01 Bảng 3.3c dòng 3, H90)', () => {
    expect(
      composeStoredMail(ENotificationKind.CustodianRoleRemoved, {
        person: 'Lê C',
        roleName: 'Kế toán',
        sources: ['Tiền mặt Mindra'],
      }).text,
    ).toBe(
      'Lê C (Người giữ quỹ) vừa bị gỡ vai trò Kế toán nên không còn đủ điều kiện giữ quỹ của: Tiền mặt Mindra. Hãy báo kế toán trưởng đổi người giữ quỹ',
    );
  });

  it('tells who can change the custodian, or the CEO when nobody can (dòng 4, H90, E91, E92)', () => {
    const notice = { person: 'Lê C', sources: ['TM-HL Quỹ tiền mặt Hoàn Long', 'VCB-HL Tiền gửi'] };
    expect(
      composeStoredMail(ENotificationKind.CustodianIneligible, { ...notice, isNobodyLeft: false })
        .text,
    ).toBe(
      'Lê C (Người giữ quỹ) không còn đủ điều kiện giữ quỹ của: TM-HL Quỹ tiền mặt Hoàn Long, VCB-HL Tiền gửi. Hãy chọn người giữ quỹ khác ở màn hình Nguồn tiền',
    );
    expect(
      composeStoredMail(ENotificationKind.CustodianIneligible, { ...notice, isNobodyLeft: true })
        .text,
    ).toBe(
      'Lê C (Người giữ quỹ) không còn đủ điều kiện giữ quỹ của: TM-HL Quỹ tiền mặt Hoàn Long, VCB-HL Tiền gửi và không còn ai đổi được người giữ quỹ. Hãy giao vai trò Kế toán cho người thay rồi đổi người giữ quỹ ở màn hình Nguồn tiền',
    );
  });
});
