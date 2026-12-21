import { ELedgerCheckType } from '@finny/shared';
import { ELedgerCheckWork, ENotificationKind } from './notification-kinds';
import { composeStoredMail } from './notification-templates';

// 16:05 UTC is 23:05 in Vietnam, on the same day.
const STARTED = '2027-01-25T16:05:00.000Z';
const ACTED = '2027-01-26T02:40:00.000Z';

const FOUND = {
  companyName: 'Mindra',
  startedAt: STARTED,
  discrepancyCount: 2,
  months: ['2027-01'],
};

/** FIN-13 Bảng 3.1: the texts of the books, word for word. */
describe('the notices of the books', () => {
  it('words a reversal for the CEO (row 3)', () => {
    expect(
      composeStoredMail(ENotificationKind.JournalReversedControl, {
        actor: 'Kế toán trưởng',
        at: '2027-01-25T09:30:00.000Z',
        companyName: 'Mindra',
        originalNumber: 'BT-2027-00010',
        reversalNumber: 'BT-2027-00011',
        month: '2027-01',
        author: 'Kế toán',
        poster: 'Kế toán trưởng',
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text: 'Kế toán trưởng vừa đảo bút toán BT-2027-00010 của Mindra bằng bút toán BT-2027-00011, kỳ 01/2027, lúc 16:30 25/01/2027. Người lập: Kế toán. Người ghi sổ: Kế toán trưởng. Mở Finny để xem lý do',
    });
  });

  it('words a run with discrepancies for the CEO (row 10)', () => {
    expect(composeStoredMail(ENotificationKind.ReconciliationDiscrepancyControl, FOUND)).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text: 'Lượt đối soát số dư của Mindra lúc 23:05 25/01/2027 có 2 dòng lệch ở kỳ 01/2027. Kế toán trưởng đã được báo để xử lý. Mở Finny để xem các dòng lệch',
    });
  });

  it('words it for whoever resolves them (row 15), every period named', () => {
    expect(
      composeStoredMail(ENotificationKind.ReconciliationDiscrepancy, {
        ...FOUND,
        months: ['2027-01', '2027-02'],
      }),
    ).toEqual({
      subject: 'Finny: đối soát số dư có dòng lệch',
      text: 'Đối soát số dư của Mindra lúc 23:05 25/01/2027 có 2 dòng lệch ở kỳ 01/2027, 02/2027. Hãy mở lượt đối soát để tìm nguyên nhân và xử lý',
    });
  });

  it('words a discrepancy marked as resolved (row 11)', () => {
    expect(
      composeStoredMail(ENotificationKind.DiscrepancyResolvedControl, {
        actor: 'Kế toán trưởng',
        at: ACTED,
        companyName: 'Mindra',
        startedAt: STARTED,
        months: ['2027-01'],
      })?.text,
    ).toBe(
      'Kế toán trưởng vừa đánh dấu đã xử lý 1 dòng chênh lệch của lượt đối soát lúc 23:05 25/01/2027 của Mindra, kỳ 01/2027, lúc 09:40 26/01/2027. Mở Finny để xem lý do',
    );
  });

  it('words a recalculation (row 12)', () => {
    expect(
      composeStoredMail(ENotificationKind.BalanceRecalculatedControl, {
        actor: 'Kế toán trưởng',
        at: ACTED,
        companyName: 'Mindra',
        remainingCount: 0,
      })?.text,
    ).toBe(
      'Kế toán trưởng vừa tính lại số dư từ sổ của Mindra cho mọi kỳ, kể cả kỳ đã khóa, lúc 09:40 26/01/2027. Còn 0 dòng lệch. Mở Finny để xem lý do',
    );
  });

  it.each([
    [
      ELedgerCheckType.EntryChecksum,
      ['BT-2027-00003'],
      'bị sửa ngoài Finny: bút toán BT-2027-00003 có mã kiểm tra khác mã đã lưu',
    ],
    [
      ELedgerCheckType.PeriodChecksum,
      [],
      'bị sửa ngoài Finny: mã kiểm tra sổ của kỳ khác mã đã lưu lúc khóa kỳ',
    ],
    [ELedgerCheckType.NumberGap, ['BT-2027-00032'], 'thiếu số bút toán BT-2027-00032'],
  ])('words the tampering of type %s for the CEO (row 13)', (checkType, entryNumbers, found) => {
    expect(
      composeStoredMail(ENotificationKind.LedgerTamperControl, {
        companyName: 'Mindra',
        checkType,
        months: ['2027-01'],
        detectedAt: STARTED,
        entryNumbers,
        moreCount: 0,
      })?.text,
    ).toBe(
      `Kiểm tra hằng đêm lúc 23:05 25/01/2027 thấy sổ của Mindra kỳ 01/2027 ${found}. Hệ thống đã mở sự cố sửa dữ liệu. Mindra chưa khóa kỳ và chưa tính lại số dư từ sổ được cho tới khi sự cố được giải quyết`,
    );
  });

  it('counts the numbers it does not list', () => {
    expect(
      composeStoredMail(ENotificationKind.LedgerTamperControl, {
        companyName: 'Mindra',
        checkType: ELedgerCheckType.NumberGap,
        months: ['2027-01'],
        detectedAt: STARTED,
        entryNumbers: ['BT-2027-00032', 'BT-2027-00033'],
        moreCount: 5,
      })?.text,
    ).toContain('thiếu số bút toán BT-2027-00032, BT-2027-00033 và 5 số khác.');
  });

  it.each([
    [
      ELedgerCheckType.PeriodChecksum,
      [],
      'mã kiểm tra sổ không khớp, sổ đã bị thay đổi sau khi khóa kỳ',
    ],
    [
      ELedgerCheckType.EntryChecksum,
      ['BT-2027-00003'],
      'bút toán BT-2027-00003 có mã kiểm tra khác mã đã lưu, sổ đã bị sửa ngoài Finny',
    ],
  ])(
    'says who pressed "Kiểm tra sổ" when it finds %s (FIN-02 Bảng 3.1 row 4)',
    (checkType, entryNumbers, found) => {
      expect(
        composeStoredMail(ENotificationKind.LedgerTamperControl, {
          companyName: 'Hoàn Long',
          checkType,
          months: ['2027-12'],
          detectedAt: '2028-02-15T03:00:00.000Z',
          entryNumbers,
          moreCount: 0,
          actor: 'Kế toán trưởng',
        })?.text,
      ).toBe(
        `Kế toán trưởng vừa bấm Kiểm tra sổ kỳ 12/2027 của Hoàn Long lúc 10:00 15/02/2028: ${found}. Hệ thống đã mở sự cố sửa dữ liệu. Hãy mở sự cố để theo dõi`,
      );
    },
  );

  it('tells the administrators neither an entry nor a figure (row 17)', () => {
    const facts = {
      companyName: 'Hoàn Long',
      checkType: ELedgerCheckType.NumberGap,
      months: ['2027-10'],
      detectedAt: '2027-11-15T16:05:00.000Z',
    };
    expect(
      composeStoredMail(ENotificationKind.LedgerTamperAdmin, {
        ...facts,
        lastMatchedAt: '2027-11-14T16:05:00.000Z',
      }),
    ).toEqual({
      subject: 'Finny: sổ có dấu hiệu bị sửa ngoài Finny',
      text: 'Sổ của Hoàn Long kỳ 10/2027 có dấu hiệu bị sửa ngoài Finny (loại: nhảy số bút toán). Lần kiểm khớp gần nhất 23:05 14/11/2027, phát hiện 23:05 15/11/2027. Hãy kiểm tra truy cập cơ sở dữ liệu trong khoảng này',
    });
    expect(
      composeStoredMail(ENotificationKind.LedgerTamperAdmin, { ...facts, lastMatchedAt: null })
        ?.text,
    ).toContain('Chưa có lần kiểm khớp nào trước đó, phát hiện 23:05 15/11/2027.');
  });

  it('words a run that stopped half-way (row 18)', () => {
    expect(
      composeStoredMail(ENotificationKind.ReconciliationRunFailed, {
        companyName: 'Mindra',
        startedAt: STARTED,
        work: ELedgerCheckWork.Reconciliation,
      }),
    ).toEqual({
      subject: 'Finny: đối soát số dư bị lỗi',
      text: 'Lượt đối soát số dư lúc 23:05 25/01/2027 của Mindra bị lỗi, chưa chạy xong. Đêm sau hệ thống chạy lượt mới. Mở Finny để xem lượt bị lỗi',
    });
  });
});
