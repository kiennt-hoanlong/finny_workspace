import { EPeriodLockConditionCode } from '@finny/shared';
import { ENotificationKind } from './notification-kinds';
import { composeStoredMail } from './notification-templates';

// 17:30 10/02/2027 in Vietnam.
const AT = '2027-02-10T10:30:00.000Z';
const HASH = 'c41e8b07d2a95f36e1b04c7a9d38f2e65b10a4c3f97d82e6a5b3c1d0e4f7a829';
const ACTOR = 'Nguyễn Văn A (Kế toán trưởng)';
const CONTROL = 'Finny: thông báo kiểm soát';
const base = { at: AT, period: '2027-01', companyName: 'Hoàn Long' };

describe('notices of locking and reopening periods (FIN-02 Bảng 3.1)', () => {
  it('H04: dòng 1, a lock with its hash', () => {
    expect(
      composeStoredMail(ENotificationKind.PeriodLockedControl, {
        ...base,
        actor: ACTOR,
        ledgerHash: HASH,
        change: null,
      }),
    ).toEqual({
      subject: CONTROL,
      text: `Kỳ 01/2027 của Hoàn Long vừa được ${ACTOR} khóa lúc 17:30 10/02/2027. Mã kiểm tra sổ: ${HASH}`,
    });
  });

  it('H16, H17: dòng 2, a lock again with the entries added, amended and cancelled', () => {
    const text = composeStoredMail(ENotificationKind.PeriodLockedControl, {
      ...base,
      actor: ACTOR,
      ledgerHash: HASH,
      change: {
        previousLockedAt: '2027-02-09T10:30:00.000Z',
        added: ['BT-2027-00046'],
        amended: ['BT-2027-00012', 'BT-2027-00013'],
        cancelled: ['BT-2027-00020'],
      },
    }).text;

    expect(text).toBe(
      `Kỳ 01/2027 của Hoàn Long vừa được ${ACTOR} khóa lại lúc 17:30 10/02/2027. Sổ đã thay đổi so với lần khóa lúc 17:30 09/02/2027: thêm 1 bút toán BT-2027-00046; sửa 2 bút toán BT-2027-00012, BT-2027-00013; hủy 1 bút toán BT-2027-00020. Mã kiểm tra sổ mới: ${HASH}`,
    );
  });

  it('H46: dòng 2 without a list: the books changed outside Finny', () => {
    const text = composeStoredMail(ENotificationKind.PeriodLockedControl, {
      ...base,
      actor: ACTOR,
      ledgerHash: HASH,
      change: {
        previousLockedAt: '2027-02-09T10:30:00.000Z',
        added: [],
        amended: [],
        cancelled: [],
      },
    }).text;

    expect(text).toBe(
      `Kỳ 01/2027 của Hoàn Long vừa được ${ACTOR} khóa lại lúc 17:30 10/02/2027. Sổ đã thay đổi so với lần khóa lúc 17:30 09/02/2027. Mã kiểm tra sổ mới: ${HASH}`,
    );
  });

  it('H12: dòng 3, a reopening without its reason', () => {
    expect(
      composeStoredMail(ENotificationKind.PeriodReopenedControl, { ...base, actor: ACTOR }),
    ).toEqual({
      subject: CONTROL,
      text: `${ACTOR} vừa mở lại kỳ 01/2027 của Hoàn Long lúc 17:30 10/02/2027. Mở Finny để xem lý do. Hãy xem lại nếu việc này không theo chỉ đạo`,
    });
  });

  it('H26, E32: dòng 4, column "Chưa có FIN-21" of issue #37, with the link to the period', () => {
    expect(
      composeStoredMail(ENotificationKind.PeriodLedgerMismatchControl, {
        ...base,
        actor: ACTOR,
        link: 'https://finny.example/catalogs/fiscal-years/y?status=all&period=p',
      }),
    ).toEqual({
      subject: CONTROL,
      text: `${ACTOR} vừa bấm Kiểm tra sổ kỳ 01/2027 của Hoàn Long lúc 17:30 10/02/2027 và thấy sổ kế toán đã bị sửa ngoài Finny sau khi khóa kỳ. Hãy yêu cầu Kế toán trưởng kiểm tra lại sổ kỳ này: https://finny.example/catalogs/fiscal-years/y?status=all&period=p`,
    });
    expect(
      composeStoredMail(ENotificationKind.PeriodLedgerMismatchControl, {
        ...base,
        actor: ACTOR,
        link: null,
      }).text,
    ).toBe(
      `${ACTOR} vừa bấm Kiểm tra sổ kỳ 01/2027 của Hoàn Long lúc 17:30 10/02/2027 và thấy sổ kế toán đã bị sửa ngoài Finny sau khi khóa kỳ. Hãy yêu cầu Kế toán trưởng kiểm tra lại sổ kỳ này`,
    );
  });

  it('H31: dòng 5, days overdue, the deadline and the conditions not met', () => {
    expect(
      composeStoredMail(ENotificationKind.PeriodLockOverdueControl, {
        period: '2027-01',
        companyName: 'Hoàn Long',
        overdueDays: 9,
        deadline: '2027-02-20',
        unmet: [EPeriodLockConditionCode.NoDraftEntries],
      }),
    ).toEqual({
      subject: CONTROL,
      text: 'Kỳ 01/2027 của Hoàn Long đã quá hạn khóa kỳ 9 ngày, hạn là 20/02/2027. Điều kiện khóa chưa đạt: còn bút toán nháp. Hãy nhắc Kế toán trưởng khóa kỳ',
    });
  });

  it('dòng 5 with every condition met says none', () => {
    expect(
      composeStoredMail(ENotificationKind.PeriodLockOverdueControl, {
        period: '2027-03',
        companyName: 'Mindra',
        overdueDays: 7,
        deadline: '2027-04-20',
        unmet: [
          EPeriodLockConditionCode.PreviousPeriodsLocked,
          EPeriodLockConditionCode.ChiefAccountantNamed,
          EPeriodLockConditionCode.NoOpenIncident,
        ],
      }).text,
    ).toBe(
      'Kỳ 03/2027 của Mindra đã quá hạn khóa kỳ 7 ngày, hạn là 20/04/2027. Điều kiện khóa chưa đạt: còn kỳ trước chưa khóa; pháp nhân chưa khai báo kế toán trưởng; còn sự cố sửa dữ liệu chưa giải quyết. Hãy nhắc Kế toán trưởng khóa kỳ',
    );
    expect(
      composeStoredMail(ENotificationKind.PeriodLockOverdueControl, {
        period: '2027-03',
        companyName: 'Mindra',
        overdueDays: 7,
        deadline: '2027-04-20',
        unmet: [],
      }).text,
    ).toBe(
      'Kỳ 03/2027 của Mindra đã quá hạn khóa kỳ 7 ngày, hạn là 20/04/2027. Hãy nhắc Kế toán trưởng khóa kỳ',
    );
  });

  it('H32: dòng 6, the statements of a year not filed in time', () => {
    expect(
      composeStoredMail(ENotificationKind.FsIssueOverdueControl, {
        year: 2027,
        companyName: 'Hoàn Long',
        yearEndDate: '2027-12-31',
        days: 90,
      }),
    ).toEqual({
      subject: CONTROL,
      text: 'Năm 2027 của Hoàn Long kết thúc 31/12/2027, đã quá 90 ngày mà chưa điền ngày phát hành báo cáo tài chính năm. Hãy nhắc Kế toán trưởng điền ngày phát hành sau khi nộp báo cáo',
    });
  });

  it('H10: dòng 18 to the requester, dòng 23 to the decider', () => {
    const expired = { ...base, period: '2027-12', nextPeriod: '2028-01' };

    expect(composeStoredMail(ENotificationKind.PeriodReopenExpired, expired).text).toBe(
      'Đề nghị mở lại kỳ 12/2027 của Hoàn Long đã hết hiệu lực vì kỳ 01/2028 vừa được khóa lúc 17:30 10/02/2027. Kỳ 12/2027 vẫn Đã khóa',
    );
    expect(composeStoredMail(ENotificationKind.PeriodReopenExpiredDecider, expired).text).toBe(
      'Đề nghị mở lại kỳ 12/2027 của Hoàn Long đang chờ bạn xác nhận đã hết hiệu lực vì kỳ 01/2028 vừa được khóa lúc 17:30 10/02/2027. Bạn không cần làm gì thêm',
    );
  });

  it('H13: dòng 19 to the named chief accountant, with the deadline to lock again', () => {
    expect(
      composeStoredMail(ENotificationKind.PeriodRelockReminder, {
        actor: 'Trần B (Tổng giám đốc)',
        period: '2027-12',
        companyName: 'Hoàn Long',
        deadline: '2028-01-20',
      }),
    ).toEqual({
      subject: 'Finny: việc cần xử lý',
      text: 'Kỳ 12/2027 của Hoàn Long vừa được Trần B (Tổng giám đốc) mở lại. Mở Finny để xem lý do. Hãy sửa và khóa lại trước 20/01/2028',
    });
  });

  it('H20: dòng 27 to the CEO of the other company', () => {
    expect(
      composeStoredMail(ENotificationKind.PeriodReopenConfirmedControl, {
        ...base,
        period: '2027-12',
        actor: 'Trần B (Tổng giám đốc)',
      }).text,
    ).toBe(
      'Trần B (Tổng giám đốc) vừa xác nhận đề nghị mở lại kỳ 12/2027 của Hoàn Long lúc 17:30 10/02/2027. Mở Finny để xem lý do. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
  });
});
