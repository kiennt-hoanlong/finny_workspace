import {
  EApiErrorCode,
  EEntryImportMarkCode,
  EJournalBlockerCode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
} from '@finny/shared';

import { createI18n } from '@/i18n';

import { formatJournalErrorCode, formatJournalIssue } from './issue-text';

import type { IJournalIssue } from '@finny/shared';

import type { IJournalIssueContext } from './issue-text';

const RENT = { id: 'a-6427', code: '6427', name: 'Chi phí' };
const BANK = { id: 'a-112', code: '112', name: 'Tiền gửi' };

const context = {
  slots: [
    { row: 0, side: null, account: RENT },
    { row: 1, side: null, account: BANK },
    { row: 2, side: null, account: null },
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
  const tell = (value: IJournalIssue, rest: IJournalIssueContext = {}) =>
    formatJournalIssue(createI18n('vi').getFixedT('vi', 'journal'), value, {
      ...context,
      ...rest,
    });

  it('names the period, the day and the amount as the books write them', () => {
    expect(tell(issue(EJournalIssueCode.PeriodNotOpen, { params: { period: '2027-01' } }))).toBe(
      'Kỳ 01/2027 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở',
    );
    expect(
      tell(issue(EJournalIssueCode.EntryUnbalanced, { params: { difference: '3000000' } })),
    ).toBe('Tổng Nợ và tổng Có chưa bằng nhau, lệch 3.000.000. Hãy sửa số tiền các dòng');
    // UC 4.18, 4b: in the MISA version an entry stays in its period.
    const params = { period: '2027-01', from: '2027-01-01', to: '2027-01-31' };
    expect(tell(issue(EJournalIssueCode.PostingDateOutsidePeriod, { params }))).toBe(
      'Ngày hạch toán phải thuộc kỳ 01/2027. Hãy chọn ngày từ 01/01/2027 đến 31/01/2027',
    );
    expect(
      tell(
        issue(EJournalIssueCode.PeriodBeforeFirst, {
          params: { date: '2025-05-15', firstPeriod: '2025-07' },
        }),
      ),
    ).toBe(
      'Ngày 15/05/2025 nằm trước kỳ đầu tiên dùng Finny (07/2025). Hãy nhập ngày từ 01/07/2025 trở đi',
    );
  });

  it('quotes the account the server refused, or that of the line on the form', () => {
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
    // The form may name another account by now.
    expect(
      tell(
        issue(EJournalIssueCode.LineAccountManualBlocked, {
          lineNo: 2,
          params: { accountCode: '11211' },
        }),
      ),
    ).toBe('Tài khoản 11211 ở mức Chặn, không lập tay được. Hãy chọn tài khoản khác');
  });

  it('offers the account to choose in place of one that takes no entry (UC 4.2, 4a)', () => {
    const refused = (substituteCode: string | null) =>
      issue(EJournalIssueCode.LineAccountNotPostable, {
        lineNo: 2,
        field: 'accountId',
        params: { accountCode: '112', reason: 'HAS_CHILDREN', substituteCode },
      });

    expect(tell(refused('1121'))).toBe(
      'Dòng 2: tài khoản 112 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng, như 1121',
    );
    expect(tell(refused(null))).toBe(
      'Dòng 2: tài khoản 112 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng',
    );
  });

  it('says the two lines of a pair by the number of their row', () => {
    const pairs = {
      ...context,
      slots: [
        { row: 0, side: 'debit' as const, account: RENT },
        { row: 0, side: 'credit' as const, account: BANK },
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

  it('refuses a due date before the document (UC 4.2, 9j)', () => {
    expect(tell(issue(EJournalIssueCode.LineDueDateBeforeDocumentDate, { lineNo: 3 }))).toBe(
      'Dòng 3: hạn thanh toán phải từ ngày chứng từ trở đi. Hãy sửa hạn thanh toán',
    );
  });

  it.each([
    [
      EJournalBlockerCode.PostingDateOtherFiscalYear,
      { fiscalYear: 2027, date: '2026-12-31' },
      'Ngày hạch toán 31/12/2026 thuộc năm tài chính khác với bút toán. Hãy hủy bút toán rồi lập bút toán mới',
    ],
    [
      EJournalBlockerCode.DocumentDateOtherCycle,
      { cycleKey: '2027', date: '2026-12-31', documentNumber: 'PKT-2027-00020' },
      'Ngày chứng từ 31/12/2026 khác chu kỳ đánh số của số chứng từ PKT-2027-00020. Hãy hủy bút toán rồi lập bút toán mới',
    ],
    [
      EJournalBlockerCode.ReversalDateBeforeOriginal,
      { originalDate: '2027-03-15' },
      'Ngày hạch toán của bút toán đảo không được trước ngày hạch toán của bút toán gốc 15/03/2027. Hãy chọn lại ngày',
    ],
  ])('says why an entry in the books cannot move to a date: %s (UC 4.5)', (code, params, text) => {
    expect(tell(issue(code, { field: 'postingDate', params }))).toBe(text);
  });

  it('asks for the whole document, to post the entry or to save one in the books', () => {
    const missing = issue(EJournalIssueCode.DocumentInfoMissing, {
      params: { missing: ['documentDate'] },
    });

    expect(tell(missing)).toBe(
      'Bút toán chưa có đủ loại chứng từ, số chứng từ và ngày chứng từ. Hãy nhập đủ rồi ghi sổ',
    );
    expect(tell(missing, { isAmendment: true })).toBe(
      'Bút toán chưa có đủ loại chứng từ, số chứng từ và ngày chứng từ. Hãy nhập đủ rồi bấm Lưu',
    );
  });

  it.each([
    ['fundSourceId', 'VCB2-MD', 'nguồn tiền VCB2-MD', 'nguồn tiền'],
    ['departmentId', 'KD', 'phòng ban KD', 'phòng ban'],
    ['expenseItemId', 'CP02', 'hạng mục chi phí CP02', 'hạng mục chi phí'],
    ['projectId', 'DA001', 'dự án DA001', 'dự án'],
    ['projectItemId', 'HM01', 'hạng mục con HM01', 'hạng mục con'],
    ['partnerId', 'DT00150', 'đối tác DT00150', 'đối tác'],
  ])('names what %s of a line points to, no longer in use (4e)', (field, code, named, kind) => {
    expect(
      tell(
        issue(EJournalIssueCode.LineReferenceInactive, {
          lineNo: 1,
          field,
          params: { reference: code },
        }),
      ),
    ).toBe(`Dòng 1: ${named} không dùng được. Hãy chọn ${kind} đang dùng`);
  });

  it('says so without the code of one the server does not name', () => {
    const params = { reference: null };

    expect(
      tell(
        issue(EJournalIssueCode.LineReferenceInactive, {
          lineNo: 1,
          field: 'departmentId',
          params,
        }),
      ),
    ).toBe('Dòng 1: phòng ban không dùng được. Hãy chọn phòng ban đang dùng');
  });

  it('names what the general part points to without a line (4e)', () => {
    const stopped = (field: string, reference: string) =>
      issue(EJournalIssueCode.EntryReferenceInactive, { field, params: { reference } });

    expect(tell(stopped('documentTypeId', 'PKT'))).toBe(
      'Loại chứng từ PKT không dùng được. Hãy chọn loại chứng từ đang dùng',
    );
    expect(tell(stopped('currencyCode', 'USD'))).toBe(
      'Loại tiền USD không dùng được. Hãy chọn loại tiền đang dùng',
    );
  });

  it('sends a line to a fund source of its own account (4f)', () => {
    expect(
      tell(
        issue(EJournalIssueCode.LineFundSourceOtherAccount, {
          lineNo: 1,
          field: 'fundSourceId',
          params: { reference: 'VCB-MD', accountCode: '1122' },
        }),
      ),
    ).toBe(
      'Dòng 1: nguồn tiền VCB-MD không gắn với tài khoản 1122. Hãy chọn nguồn tiền của tài khoản 1122',
    );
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
      'Dòng 1: tài khoản 1122 có 1.000,00 USD mà chưa có số tiền Việt, chưa tính được tỷ giá. Hãy nhập số tiền Việt',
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

  it.each([
    ['debit', undefined, 'Số tiền Nợ'],
    ['credit', undefined, 'Số tiền Có'],
    // A pair has one amount for its two lines, whichever the server names.
    ['debit', 1, 'Số tiền'],
    ['credit', 1, 'Số tiền'],
  ])(
    'names the box of %s too long as its column does, pair %s (BA-Q-090)',
    (field, pairNo, box) => {
      const tooLong = issue(EJournalIssueCode.LineAmountTooLong, {
        lineNo: 1,
        pairNo,
        field,
        params: { maxDigits: 15 },
      });

      expect(tell(tooLong)).toBe(
        `Dòng 1: ${box} là số nguyên đồng, tối đa 15 chữ số. Hãy nhập lại`,
      );
    },
  );

  it('says how long a foreign amount and the descriptions may be (BA-Q-089, BA-Q-090)', () => {
    expect(
      tell(
        issue(EJournalIssueCode.LineForeignAmountTooLong, {
          lineNo: 2,
          field: 'foreignAmount',
          params: { maxDigits: 15 },
        }),
      ),
    ).toBe('Dòng 2: Số tiền nguyên tệ tối đa 15 chữ số phần nguyên. Hãy nhập lại');
    expect(
      tell(
        issue(EJournalIssueCode.EntryTextTooLong, {
          field: 'description',
          params: { maxLength: 255 },
        }),
      ),
    ).toBe('Diễn giải tối đa 255 ký tự. Hãy rút gọn');
    expect(
      tell(
        issue(EJournalIssueCode.LineTextTooLong, {
          lineNo: 2,
          field: 'description',
          params: { maxLength: 255 },
        }),
      ),
    ).toBe('Dòng 2: Diễn giải dòng tối đa 255 ký tự. Hãy rút gọn');
  });

  it('says which year a restatement waits for (UC 4.4, câu 6i)', () => {
    expect(
      tell(issue(EJournalIssueCode.RestatedYearNotIssued, { params: { fiscalYear: 2027 } })),
    ).toBe(
      'Năm 2027 chưa phát hành báo cáo tài chính nên chưa ghi qua tài khoản 4211. Hãy sửa vào sổ của chính năm 2027, hoặc điền ngày phát hành ở Danh mục › Năm và kỳ nếu đã phát hành',
    );
  });

  it('says who is paid the month already, or that somebody is (UC 4.16, 2i; QT-59 d)', () => {
    const paid = (
      employeeCode: string | null,
      holderNumber: string | null = 'BT-2025-00004',
    ): IJournalIssue =>
      issue(EJournalIssueCode.EmployeePaidAlready, {
        params: {
          employeeCode,
          salaryMonth: '2025-07',
          holderId: 'je-4',
          holderNumber,
          holderDate: '2025-07-31',
        },
      });
    const inBooks =
      'đã có lương nhập bù tháng 07/2025 ở bút toán BT-2025-00004. Hãy sửa bút toán BT-2025-00004, hoặc hủy bút toán đó rồi làm lại';

    expect(tell(paid('NV012'))).toBe(`Nhân viên NV012 ${inBooks}`);
    expect(tell(paid(null))).toBe(`Nhân viên của bút toán này ${inBooks}`);
    // A draft has no number, and correcting it would leave the two in each other's way.
    expect(tell(paid('NV012', null))).toBe(
      'Nhân viên NV012 đã có lương nhập bù tháng 07/2025 ở bút toán nháp ngày 31/07/2025. Hãy xóa bút toán nháp đó rồi làm lại',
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
      fiscalYear: 2027,
      mark: EEntryImportMarkCode.DepartmentUnusable,
    };
    const fieldOf = (code: string): string =>
      code === EJournalIssueCode.EntryReferenceInactive ? 'documentTypeId' : 'partnerId';
    const silent = Object.values(EJournalIssueCode).filter(
      (code) =>
        !dropped.includes(code) &&
        tell(issue(code, { lineNo: 1, field: fieldOf(code), params })) === null,
    );

    expect(silent).toEqual([]);
  });

  it('says the refusals that stop a save on their own, and leaves the others to the app', () => {
    const t = createI18n('vi').getFixedT('vi', 'journal');

    expect(formatJournalErrorCode(t, EApiErrorCode.PeriodLocking, 'Hoàn Long')).toBe(
      'Kỳ kế toán đang được khóa nên chưa ghi vào sổ được. Hãy chờ khóa kỳ xong rồi thử lại',
    );
    expect(formatJournalErrorCode(t, EApiErrorCode.JournalEntryInPayrollImport, '')).toBe(
      'Bút toán của lần nhập lương không đổi được Ngày hạch toán và Loại chứng từ. Hãy giữ nguyên hai ô này',
    );
    expect(formatJournalErrorCode(t, EApiErrorCode.ChiefAccountantMissing, 'Mindra')).toBe(
      'Mindra chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở màn hình Khai báo pháp nhân rồi ghi sổ',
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

  it('quotes what a catch-up file has where the draft still has nothing (UC 4.17, 5a)', () => {
    const { ImportMarkStanding } = EJournalIssueCode;
    const partyMark = { mark: EEntryImportMarkCode.PartyUnusable, partyCode: 'DT00999' };
    const typeMark = { mark: EEntryImportMarkCode.VoucherTypeUnusable, name: 'Phiếu tạm' };

    expect(
      tell(issue(ImportMarkStanding, { lineNo: 3, params: partyMark }), {
        slots: undefined,
        companyName: 'Mindra',
      }),
    ).toBe(
      'Dòng 3: mã đối tượng DT00999 không dùng được ở Mindra. Hãy thêm đối tác ở FIN-03, hoặc nhờ người giữ vai trò Nhân sự thêm hồ sơ nhân viên, hoặc chọn mã khác',
    );
    expect(tell(issue(ImportMarkStanding, { params: typeMark }))).toBe(
      'Loại chứng từ Phiếu tạm không dùng được. Hãy chọn loại chứng từ đang dùng ở FIN-02 trước khi ghi sổ',
    );
    // A mark of a newer backend.
    expect(tell(issue(ImportMarkStanding, { lineNo: 1, params: { mark: 'NEW' } }))).toBeNull();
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
