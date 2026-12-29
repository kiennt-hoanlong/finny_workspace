import {
  EApiErrorCode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
} from '@finny/shared';

import { createI18n } from '@/i18n';

import { formatJournalErrorCode, formatJournalIssue } from './issue-text';

import type { IJournalIssue } from '@finny/shared';

const RENT = { id: 'a-6427', code: '6427', name: 'Chi phí' };
const BANK = { id: 'a-112', code: '112', name: 'Tiền gửi' };

const context = {
  documentDate: '2027-01-12',
  slots: [
    { row: 0, side: null, account: RENT, dueDate: null },
    { row: 1, side: null, account: BANK, dueDate: null },
    { row: 2, side: null, account: null, dueDate: '2027-01-05' },
  ],
  documentNumber: 'PKT-2027-00020',
  companyName: 'Hoàn Long',
};

const issue = (code: IJournalIssue['code'], rest: Partial<IJournalIssue> = {}): IJournalIssue => ({
  code,
  severity: EJournalIssueSeverity.Error,
  ...rest,
});

describe('formatJournalIssue', () => {
  const tell = (value: IJournalIssue) =>
    formatJournalIssue(createI18n('vi').getFixedT('vi', 'journal'), value, context);

  it('names the period, the day and the amount as the books write them', () => {
    expect(tell(issue(EJournalIssueCode.PeriodNotOpen, { params: { period: '2027-01' } }))).toBe(
      'Kỳ 01/2027 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở',
    );
    expect(
      tell(issue(EJournalIssueCode.EntryUnbalanced, { params: { difference: '3000000' } })),
    ).toBe('Tổng Nợ và tổng Có chưa bằng nhau, lệch 3.000.000. Hãy sửa số tiền các dòng');
  });

  it('quotes the account of the line from the form', () => {
    expect(tell(issue(EJournalIssueCode.LineFundSourceRequired, { lineNo: 2 }))).toBe(
      'Dòng 2: tài khoản 112 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền',
    );
    expect(
      tell(
        issue(EJournalIssueCode.LineDimensionRequired, {
          lineNo: 1,
          params: { dimension: 'EXPENSE_ITEM' },
        }),
      ),
    ).toBe('Dòng 1: tài khoản 6427 bắt buộc có hạng mục chi phí. Hãy chọn hạng mục chi phí');
  });

  it('says the two lines of a pair by the number of their row', () => {
    const pairs = {
      ...context,
      slots: [
        { row: 0, side: 'debit' as const, account: RENT, dueDate: null },
        { row: 0, side: 'credit' as const, account: BANK, dueDate: null },
      ],
    };

    expect(
      formatJournalIssue(
        createI18n('vi').getFixedT('vi', 'journal'),
        issue(EJournalIssueCode.LineFundSourceRequired, { lineNo: 2 }),
        pairs,
      ),
    ).toBe('Dòng 1: tài khoản 112 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền');
  });

  it('quotes the number on screen and says when none was issued yet', () => {
    expect(tell(issue(EJournalIssueCode.DocumentNumberExceedsSequence))).toBe(
      'Số PKT-2027-00020 trùng dạng dãy số tự động và lớn hơn số đã cấp gần nhất chưa có. Hãy dùng số khác hoặc để hệ thống cấp số',
    );
  });

  it('names the numbering cycle a duplicate number is used in', () => {
    expect(
      tell(issue(EJournalIssueCode.DocumentNumberDuplicate, { params: { cycleKey: '2027' } })),
    ).toBe(
      'Số chứng từ PKT-2027-00020 đã được dùng trong chu kỳ đánh số năm 2027. Hãy dùng số khác',
    );
    expect(
      tell(issue(EJournalIssueCode.DocumentNumberDuplicate, { params: { cycleKey: 'ALL' } })),
    ).toBe('Số chứng từ PKT-2027-00020 đã được dùng. Hãy dùng số khác');
  });

  it('names the cycle of a closed sequence and the period that closed it (UC 4.4 8c)', () => {
    const closed = (cycleKey: string, lockedPeriod: string) =>
      tell(
        issue(EJournalIssueCode.DocumentSequenceClosed, {
          params: { documentTypeName: 'Phiếu kế toán', cycleKey, lockedPeriod },
        }),
      );

    expect(closed('2027', '2027-12')).toBe(
      'Dãy số Phiếu kế toán năm 2027 đã đóng vì kỳ 12/2027 đã khóa. Hãy sửa ngày chứng từ, gõ số của chứng từ hoặc mở lại kỳ 12/2027',
    );
    expect(closed('2027-03', '2027-03')).toBe(
      'Dãy số Phiếu kế toán tháng 03/2027 đã đóng vì kỳ 03/2027 đã khóa. Hãy sửa ngày chứng từ, gõ số của chứng từ hoặc mở lại kỳ 03/2027',
    );
  });

  it('quotes both dates of a due date before the document', () => {
    expect(tell(issue(EJournalIssueCode.LineDueDateBeforeDocumentDate, { lineNo: 3 }))).toBe(
      'Hạn thanh toán 05/01/2027 ở dòng 3 trước ngày chứng từ 12/01/2027. Hãy chọn hạn thanh toán từ ngày chứng từ trở đi',
    );
  });

  it('names the boxes the document lacks, and the box of a line no longer in use', () => {
    expect(
      tell(
        issue(EJournalIssueCode.DocumentInfoMissing, {
          params: { missing: ['documentTypeId', 'documentDate'] },
        }),
      ),
    ).toBe('Chưa nhập loại chứng từ, ngày chứng từ. Hãy nhập đủ thông tin chứng từ');
    expect(
      tell(issue(EJournalIssueCode.LineReferenceInactive, { lineNo: 3, field: 'partnerId' })),
    ).toBe('Dòng 3: đối tác đã ngừng sử dụng. Hãy chọn đối tác khác');
  });

  it('says a line in a foreign currency has no dong to work its rate out of (UC 4.2, 5a)', () => {
    expect(
      tell(
        issue(EJournalIssueCode.LineDongMissing, {
          lineNo: 1,
          params: { accountCode: '1122', foreignAmount: '1000', currencyCode: 'USD' },
        }),
      ),
    ).toBe(
      'Dòng 1: tài khoản 6427 có 1.000,00 USD mà chưa có số tiền Việt, chưa tính được tỷ giá. Hãy nhập số tiền Việt',
    );
  });

  it('sends a line of a foreign cash account to an entry in its currency (UC 4.2, 5d)', () => {
    expect(
      tell(issue(EJournalIssueCode.LineForeignCashInDong, { lineNo: 2, field: 'accountId' })),
    ).toBe(
      'Dòng 2: tài khoản 112 chỉ dùng với loại tiền ngoại tệ mà bút toán đang có loại tiền VND. Hãy đổi loại tiền của bút toán sang ngoại tệ',
    );
  });

  it('says the foreign amount a line lacks and a broken pair', () => {
    expect(
      tell(
        issue(EJournalIssueCode.LineDimensionRequired, {
          lineNo: 2,
          params: { dimension: EJournalLineDimension.ForeignAmount },
        }),
      ),
    ).toBe('Dòng 2: tài khoản 112 bắt buộc có số nguyên tệ lớn hơn 0. Hãy nhập số nguyên tệ');
    expect(tell(issue(EJournalIssueCode.PairInvalid, { lineNo: 2 }))).toBe(
      'Dòng 2: mỗi cặp cần một tài khoản Nợ, một tài khoản Có và một số tiền lớn hơn 0',
    );
  });

  it('has a sentence for every code of G2 mục 6 the server sends', () => {
    // It went with the bank rate (chốt 18/12).
    const dropped: string[] = [EJournalIssueCode.RateBankDefaultMissing];
    const params = {
      period: '2027-01',
      date: '2027-01-12',
      difference: 1,
      missing: ['documentTypeId'],
      reason: 'NOT_LEAF',
      dimension: EJournalLineDimension.Department,
      foreignAmount: '1000.00',
      currencyCode: 'USD',
      originalEntryNumber: 'BT-2027-00001',
    };
    const silent = Object.values(EJournalIssueCode).filter(
      (code) =>
        !dropped.includes(code) &&
        tell(issue(code, { lineNo: 1, field: 'partnerId', params })) === null,
    );

    expect(silent).toEqual([]);
  });

  it('says the refusals that stop a save on their own, and leaves the others to the app', () => {
    const t = createI18n('vi').getFixedT('vi', 'journal');

    expect(formatJournalErrorCode(t, EApiErrorCode.PeriodLocking, 'Hoàn Long')).toBe(
      'Kỳ kế toán đang được khóa nên chưa ghi vào sổ được. Hãy chờ khóa kỳ xong rồi thử lại',
    );
    expect(formatJournalErrorCode(t, EApiErrorCode.JournalEntryInPayrollImport, '')).toContain(
      'Lương nhập bù',
    );
    expect(formatJournalErrorCode(t, EApiErrorCode.Forbidden, '')).toBeNull();
  });

  it('FIN-02 4.15 3d refuses an internal project on a line of Chi phí cho dự án', () => {
    expect(
      tell(
        issue(EJournalIssueCode.ProjectWithoutCustomer, {
          lineNo: 2,
          field: 'projectId',
          params: { reference: 'DA-2027-02' },
        }),
      ),
    ).toBe(
      'Hạng mục Chi phí cho dự án chỉ dùng cho dự án có khách hàng. Hãy chọn dự án có khách hàng hoặc đổi hạng mục',
    );
  });

  it('has no sentence for a code this form does not reach', () => {
    expect(tell(issue(EJournalIssueCode.RateBankDefaultMissing))).toBeNull();
  });

  it('says what the issue carries when no form is around it', () => {
    const t = createI18n('vi').getFixedT('vi', 'journal');

    expect(
      formatJournalIssue(
        t,
        issue(EJournalIssueCode.LineFundSourceRequired, {
          lineNo: 3,
          params: { accountCode: '1121' },
        }),
      ),
    ).toBe('Dòng 3: tài khoản 1121 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền');
  });
});
