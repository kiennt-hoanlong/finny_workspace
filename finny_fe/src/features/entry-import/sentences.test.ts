import {
  EEntryImportAskCode,
  EEntryImportColumn,
  EEntryImportFaultCode,
  EEntryImportMarkCode,
  EEntryImportMergeRefusal,
  EEntryImportReminderCode,
  EEntryImportUnkeptReason,
  EEntrySide,
} from '@finny/shared';

import { createI18n } from '@/i18n';

import {
  composeAskSentence,
  composeDuplicateSentences,
  composeFaultSentence,
  composeMarkSentences,
  composeReminderSentences,
  composeSkippedSentences,
  composeUnkeptSentences,
  isMergeOffered,
} from './sentences';

import type {
  IEntryImportDuplicate,
  IEntryImportDuplicateDraft,
  TEntryImportFault,
} from '@finny/shared';

import type { IAccountLine } from './account-lines';

const t = createI18n('vi').getFixedT('vi', 'entryImport');
const context = { t, company: 'Mindra' };

const fault = (
  code: TEntryImportFault['code'],
  params: TEntryImportFault['params'] = {},
  rowNo = 3,
): TEntryImportFault => ({ rowNo, code, params });

describe('composeFaultSentence', () => {
  const tell = (value: TEntryImportFault, documentNumber: string | null = 'PC00003') =>
    composeFaultSentence(value, documentNumber, t);

  it.each<Pick<TEntryImportFault, 'code' | 'params'> & { reason: string }>([
    {
      code: EEntryImportFaultCode.DocumentDateInvalid,
      params: {},
      reason: 'ngày chứng từ để trống hoặc sai định dạng. Hãy điền ngày theo dd/mm/yyyy',
    },
    {
      code: EEntryImportFaultCode.DocumentDateOutOfRange,
      params: { date: '2027-01-05', from: '2025-07-01', to: '2026-12-31' },
      reason:
        'ngày chứng từ 05/01/2027 nằm ngoài khoảng nhập bù, từ 07/2025 tới 12/2026. Từ 01/2027 hãy lập bút toán ở Thêm bút toán',
    },
    {
      code: EEntryImportFaultCode.PostingDateOutOfRange,
      params: { date: '2025-06-30', from: '2025-07-01', to: '2026-12-31' },
      reason:
        'ngày hạch toán 30/06/2025 nằm ngoài khoảng nhập bù, từ 07/2025 tới 12/2026. Từ 01/2027 hãy lập bút toán ở Thêm bút toán',
    },
    {
      code: EEntryImportFaultCode.AmountInvalid,
      params: {},
      reason: 'số tiền không hợp lệ. Số tiền phải lớn hơn 0 và là số đồng nguyên',
    },
    {
      code: EEntryImportFaultCode.DocumentNumberTooLong,
      params: { length: 57, max: 50 },
      reason:
        'số chứng từ dài 57 ký tự, tối đa 50 ký tự. Hãy rút gọn số chứng từ rồi nhập lại chứng từ này',
    },
    {
      code: EEntryImportFaultCode.TooManyRows,
      params: { rowCount: 1_251, max: 250 },
      reason: 'chứng từ có 1.251 dòng, tối đa 250 dòng. Hãy gộp bớt dòng rồi nhập lại chứng từ này',
    },
    {
      code: EEntryImportFaultCode.MisaAccountUnmapped,
      params: { misaAccountCode: '6422' },
      reason:
        'chưa chọn tài khoản Finny cho tài khoản MISA cũ 6422. Hãy chọn rồi nhập lại chứng từ này',
    },
    {
      code: EEntryImportFaultCode.MisaAccountMissing,
      params: { side: EEntrySide.Credit },
      reason:
        'tài khoản MISA cũ bên Có để trống, chưa chọn tài khoản Finny. Hãy chọn rồi nhập lại chứng từ này',
    },
    {
      code: EEntryImportFaultCode.SameAccount,
      params: { accountCode: '1121' },
      reason:
        'tài khoản Nợ và tài khoản Có cùng là 1121. Hãy chọn lại một trong hai tài khoản rồi nhập lại chứng từ này',
    },
  ])('says why a row keeps its document out ($code)', ({ code, params, reason }) => {
    expect(tell(fault(code, params))).toBe(
      `Chứng từ PC00003 (dòng 3 của tệp) bị bỏ qua: ${reason}`,
    );
  });

  it('names a document without a number by its row alone', () => {
    expect(tell(fault(EEntryImportFaultCode.AmountInvalid, {}, 4), null)).toBe(
      'Chứng từ (dòng 4 của tệp) bị bỏ qua: số tiền không hợp lệ. Số tiền phải lớn hơn 0 và là số đồng nguyên',
    );
  });

  it('puts the locked period first (2c)', () => {
    const locked = fault(EEntryImportFaultCode.PeriodLocked, { period: '2025-07' });

    expect(tell(locked)).toBe(
      'Kỳ 07/2025 đã khóa, bỏ qua chứng từ PC00003 (dòng 3 của tệp). Hãy nhờ Kế toán trưởng mở lại kỳ rồi nhập lại chứng từ này',
    );
    expect(tell(locked, null)).toBe(
      'Kỳ 07/2025 đã khóa, bỏ qua chứng từ (dòng 3 của tệp). Hãy nhờ Kế toán trưởng mở lại kỳ rồi nhập lại chứng từ này',
    );
  });

  it('quotes a foreign amount as the books write it, and not to who may not see pay (QT-59 d)', () => {
    const tooFine = EEntryImportFaultCode.ForeignAmountTooManyDecimals;

    expect(tell(fault(tooFine, { value: '1100.555', decimals: 3, max: 2 }))).toBe(
      'Chứng từ PC00003 (dòng 3 của tệp) bị bỏ qua: số tiền nguyên tệ 1.100,555 có ba chữ số thập phân, tối đa hai. Hãy sửa số rồi nhập lại chứng từ này',
    );
    expect(tell(fault(tooFine, { value: '1.5555', decimals: 4, max: 2 }))).toContain(
      'có 4 chữ số thập phân, tối đa hai',
    );
    expect(tell(fault(tooFine, { value: null, decimals: 3, max: 2 }))).toBe(
      'Chứng từ PC00003 (dòng 3 của tệp) bị bỏ qua: số tiền nguyên tệ có ba chữ số thập phân, tối đa hai. Hãy sửa số rồi nhập lại chứng từ này',
    );
    expect(tell(fault(EEntryImportFaultCode.ForeignAmountInvalid, { value: null }))).toBe(
      'Chứng từ PC00003 (dòng 3 của tệp) bị bỏ qua: số tiền nguyên tệ không hợp lệ. Hãy sửa số rồi nhập lại chứng từ này',
    );
  });

  it('quotes the error of Excel a cell shows, where the file says which', () => {
    const inError = EEntryImportFaultCode.CellInError;

    expect(tell(fault(inError, { column: 'Ngày hạch toán', error: '#N/A' }))).toContain(
      'cột Ngày hạch toán đang báo lỗi #N/A. Hãy sửa ô',
    );
    expect(tell(fault(inError, { column: 'Ngày hạch toán', error: null }))).toContain(
      'cột Ngày hạch toán đang báo lỗi. Hãy sửa ô',
    );
  });
});

describe('composeSkippedSentences', () => {
  it('has a line for each thing wrong with each row, and says none twice', () => {
    const unmapped = fault(EEntryImportFaultCode.MisaAccountUnmapped, { misaAccountCode: '999' });

    const sentences = composeSkippedSentences(
      [
        {
          documentNumber: 'PC00003',
          rowNos: [3, 4],
          // Both sides of row 3 have the same old account.
          faults: [unmapped, unmapped, fault(EEntryImportFaultCode.AmountInvalid, {}, 4)],
          totalAmount: null,
        },
        {
          documentNumber: null,
          rowNos: [6],
          faults: [fault(EEntryImportFaultCode.AmountInvalid, {}, 6)],
          totalAmount: null,
        },
        {
          documentNumber: null,
          rowNos: [7],
          faults: [fault(EEntryImportFaultCode.DocumentNumberTooLong, { length: 51, max: 50 }, 7)],
          totalAmount: 1_000,
        },
      ],
      t,
    );

    expect(sentences.map(({ rowNo, documentNumber }) => [rowNo, documentNumber])).toEqual([
      [3, 'PC00003'],
      [4, 'PC00003'],
      [6, 'Để trống'],
      [7, 'Quá dài'],
    ]);
  });
});

describe('composeMarkSentences', () => {
  it('says what the draft will lack, a row at a time and once', () => {
    const missing = {
      rowNo: 3,
      code: EEntryImportMarkCode.DepartmentMissing,
      params: { accountCode: '6427' },
    };

    expect(
      composeMarkSentences(
        [
          { rowNo: 2, code: EEntryImportMarkCode.DocumentNumberMissing, params: {} },
          missing,
          missing,
          {
            rowNo: 4,
            code: EEntryImportMarkCode.PartyUnusable,
            params: { partyCode: 'DT00999' },
          },
        ],
        context,
      ),
    ).toEqual([
      {
        rowNo: 2,
        text: 'Dòng 2 của tệp: thiếu số chứng từ. Hãy điền số trên chứng từ gốc trước khi ghi sổ',
      },
      {
        rowNo: 3,
        text: 'Dòng 3 của tệp: tài khoản 6427 bắt buộc phòng ban mà ô Phòng ban để trống. Hãy điền mã phòng ban trước khi ghi sổ',
      },
      {
        rowNo: 4,
        text: 'Dòng 4 của tệp: mã đối tượng DT00999 không dùng được ở Mindra. Hãy thêm đối tác ở FIN-03, hoặc nhờ người giữ vai trò Nhân sự thêm hồ sơ nhân viên, hoặc chọn mã khác',
      },
    ]);
  });
});

const draftOfNumber = (
  over: Partial<IEntryImportDuplicateDraft> = {},
): IEntryImportDuplicateDraft => ({
  id: 'je-1',
  importFileName: null,
  documentDate: '2025-07-04',
  postingDate: '2025-07-31',
  totalAmount: 12_000_000,
  refusal: null,
  ...over,
});

const duplicateOf = (over: Partial<IEntryImportDuplicate> = {}): IEntryImportDuplicate => ({
  rowNo: 3,
  documentNumber: 'PC00004',
  voucherTypeName: 'Phiếu chi',
  year: 2025,
  documentDate: '2025-07-04',
  postingDate: '2025-07-04',
  postedEntryNumbers: [],
  drafts: [],
  mergedInto: null,
  ...over,
});

describe('composeDuplicateSentences (2k)', () => {
  it('names the entries posted with the number, then the drafts, by where they are from', () => {
    expect(
      composeDuplicateSentences(
        duplicateOf({
          postedEntryNumbers: ['BT-2025-00012'],
          drafts: [
            draftOfNumber(),
            draftOfNumber({ id: 'je-2', importFileName: 'so-nhat-ky-chung-07-2025.xlsx' }),
          ],
        }),
        context,
      ),
    ).toEqual([
      'Dòng 3 của tệp: số chứng từ PC00004 của Phiếu chi năm 2025 đã có ở Mindra, bút toán BT-2025-00012 đã ghi sổ. Hệ thống tạo bút toán riêng. Hãy kiểm lại số chứng từ nếu nhập trùng',
      'Dòng 3 của tệp: số chứng từ PC00004 của Phiếu chi năm 2025 đã có ở bút toán Nháp của Mindra. Hãy chọn gộp vào bút toán Nháp đó hoặc tạo bút toán riêng',
      'Dòng 3 của tệp: số chứng từ PC00004 của Phiếu chi năm 2025 đã có ở lần nhập tệp so-nhat-ky-chung-07-2025.xlsx. Hãy chọn gộp vào bút toán Nháp đó hoặc tạo bút toán riêng',
    ]);
  });

  it.each([
    {
      refusal: EEntryImportMergeRefusal.OtherCurrency,
      reason: 'bút toán Nháp đó dùng loại tiền khác nên không gộp được',
    },
    {
      refusal: EEntryImportMergeRefusal.TooManyLines,
      reason: 'gộp vào bút toán Nháp đó thì quá 500 dòng nên không gộp được',
    },
    {
      refusal: EEntryImportMergeRefusal.PeriodLocked,
      reason: 'kỳ 07/2025 của bút toán Nháp đó đã khóa nên không gộp được',
    },
    {
      refusal: EEntryImportMergeRefusal.EditNotAllowed,
      reason: 'bạn không có quyền Sửa nên không gộp được',
    },
  ])('says why a draft does not take the rows ($refusal)', ({ refusal, reason }) => {
    const duplicate = duplicateOf({ drafts: [draftOfNumber({ refusal })] });

    expect(composeDuplicateSentences(duplicate, context)).toEqual([
      `Dòng 3 của tệp: số chứng từ PC00004 của Phiếu chi năm 2025 đã có ở bút toán Nháp của Mindra, ${reason}. Hệ thống tạo bút toán riêng`,
    ]);
    expect(isMergeOffered(duplicate)).toBe(false);
  });

  it('asks only while a draft can take the rows', () => {
    const refusal = EEntryImportMergeRefusal.PeriodLocked;

    expect(isMergeOffered(duplicateOf({ postedEntryNumbers: ['BT-2025-00012'] }))).toBe(false);
    expect(
      isMergeOffered(
        duplicateOf({ drafts: [draftOfNumber({ refusal }), draftOfNumber({ id: 'je-2' })] }),
      ),
    ).toBe(true);
  });
});

describe('composeReminderSentences', () => {
  it('lists what is only told, by row of the file, without the numbers a choice waits for', () => {
    const { VoucherTypeDiffers, DocumentDateDiffers, AccountNotInLookup } =
      EEntryImportReminderCode;

    const sentences = composeReminderSentences(
      {
        duplicates: [
          duplicateOf({ rowNo: 8, postedEntryNumbers: ['BT-2025-00012'] }),
          duplicateOf({ rowNo: 9, drafts: [draftOfNumber()] }),
        ],
        reminders: [
          {
            rowNo: 5,
            code: VoucherTypeDiffers,
            params: {
              documentNumber: 'PC00005',
              value: 'Phiếu thu',
              firstRowNo: 4,
              firstValue: null,
            },
          },
          {
            rowNo: 7,
            code: DocumentDateDiffers,
            params: {
              documentNumber: 'PC00006',
              value: '2025-07-05',
              firstRowNo: 6,
              firstValue: '2025-07-06',
            },
          },
          {
            rowNo: 2,
            code: AccountNotInLookup,
            params: { accountCode: '6428', misaAccountCode: '6427' },
          },
        ],
        unusedValues: [
          {
            column: EEntryImportColumn.Department,
            accountCodes: ['1121', '331'],
            rows: [{ rowNo: 3, value: 'KTX' }],
          },
          {
            column: EEntryImportColumn.DebitFundSource,
            accountCodes: ['6427'],
            rows: [{ rowNo: 3, value: 'VCB01' }],
          },
          {
            column: EEntryImportColumn.ForeignAmount,
            accountCodes: [],
            rows: [{ rowNo: 4, value: '1000' }],
          },
        ],
      },
      context,
    );

    expect(sentences.map(({ text }) => text)).toEqual([
      'Dòng 2 của tệp: tài khoản Finny 6428 chưa ứng với tài khoản MISA cũ 6427. Hãy kiểm lại nếu ghi nhầm',
      'Dòng 3 của tệp: ô Phòng ban ghi KTX đã bị bỏ, vì tài khoản 1121, 331 đều không dùng ô này',
      'Dòng 3 của tệp: ô Nguồn tiền Nợ ghi VCB01 đã bị bỏ, vì tài khoản 6427 không dùng ô này',
      'Dòng 4 của tệp: ô Số tiền nguyên tệ ghi 1000 đã bị bỏ, vì bút toán Nháp là tiền Việt. Hãy chọn loại tiền rồi nhập lại số này ở bút toán Nháp nếu là ngoại tệ',
      'Dòng 5 của tệp: số chứng từ PC00005 có loại chứng từ Phiếu thu, khác dòng 4 của tệp là để trống. Hệ thống tạo hai bút toán riêng. Hãy kiểm lại loại chứng từ của dòng 4 và dòng 5 nếu nhập nhầm',
      'Dòng 7 của tệp: số chứng từ PC00006 có ngày chứng từ 05/07/2025, khác dòng 6 của tệp là 06/07/2025. Hệ thống tạo hai bút toán riêng. Hãy kiểm lại ngày chứng từ của dòng 6 và dòng 7 nếu nhập nhầm',
      'Dòng 8 của tệp: số chứng từ PC00004 của Phiếu chi năm 2025 đã có ở Mindra, bút toán BT-2025-00012 đã ghi sổ. Hệ thống tạo bút toán riêng. Hãy kiểm lại số chứng từ nếu nhập trùng',
    ]);
  });
});

describe('composeAskSentence', () => {
  const { Debit, Credit } = EEntrySide;
  const rowOf = (rowNo: number, side: EEntrySide = Debit) => ({
    rowNo,
    side,
    documentNumber: 'PC00001',
    amount: 5_000_000,
    account: null,
  });
  const line = (over: Partial<IAccountLine>): IAccountLine => ({
    key: 'line',
    ask: EEntryImportAskCode.MisaAccountUnmapped,
    isFromLookup: false,
    code: '6422',
    name: null,
    suggestedCode: null,
    place: null,
    account: null,
    rows: [rowOf(2)],
    isAnswered: false,
    ...over,
  });
  const { MisaAccountMissing, AccountUnusable, SameAccount } = EEntryImportAskCode;

  it.each<[string, Partial<IAccountLine>, string]>([
    [
      'an old account without a Finny one (2e)',
      {},
      'Dòng 2 của tệp: tài khoản MISA cũ 6422 chưa đổi được sang tài khoản Finny. Hãy chọn tài khoản Finny',
    ],
    [
      'an empty old account (2e)',
      { ask: MisaAccountMissing, code: null },
      'Dòng 2 của tệp: tài khoản MISA cũ bên Nợ để trống. Hãy chọn tài khoản Finny',
    ],
    [
      'an empty old account on the credit side (2e)',
      { ask: MisaAccountMissing, code: null, rows: [rowOf(2, Credit)] },
      'Dòng 2 của tệp: tài khoản MISA cũ bên Có để trống. Hãy chọn tài khoản Finny',
    ],
    [
      'an account of the file no line takes (2g)',
      { ask: AccountUnusable, code: '112', suggestedCode: '1121' },
      'Dòng 2 của tệp: tài khoản Finny 112 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng, như 1121',
    ],
    [
      'one with no account to suggest (2g)',
      { ask: AccountUnusable, code: '64171' },
      'Dòng 2 của tệp: tài khoản Finny 64171 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng',
    ],
    [
      'one account on both sides (2h)',
      { ask: SameAccount, code: '1121', rows: [rowOf(2), rowOf(2, Credit)] },
      'Dòng 2 của tệp: tài khoản Nợ và tài khoản Có cùng là 1121. Hãy chọn lại một trong hai tài khoản',
    ],
  ])('tells %s', (_case, over, sentence) => {
    expect(composeAskSentence(line(over), t)).toBe(sentence);
  });

  it('names the rows of a line together, and counts those past the first twenty', () => {
    expect(composeAskSentence(line({ rows: [2, 3, 4, 7].map((no) => rowOf(no)) }), t)).toMatch(
      /^Dòng 2–4, 7 của tệp: /,
    );
    const many = Array.from({ length: 32 }, (_, index) => rowOf(index + 2));
    expect(composeAskSentence(line({ rows: many }), t)).toMatch(
      /^Dòng 2–21 và 12 dòng khác của tệp: /,
    );
  });

  it('names only the rows nobody chose for yet (1426-q2)', () => {
    const account = { id: 'a-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' };
    const rows = [rowOf(2), { ...rowOf(3), account }, rowOf(4)];

    expect(composeAskSentence(line({ rows }), t)).toMatch(/^Dòng 2, 4 của tệp: /);
  });

  it('has nothing to say of an account the lookup table answers', () => {
    expect(composeAskSentence(line({ ask: null }), t)).toBeNull();
  });
});

describe('composeUnkeptSentences', () => {
  it('says why a choice is for this import alone (2s, 1426-q1, 1426-q2)', () => {
    const { OwnAccount, CodeUnknown, ChoicesDiffer, LookupKept } = EEntryImportUnkeptReason;
    const base = { misaAccountCode: '6422', accountCode: '64171', companyName: null };
    expect(
      composeUnkeptSentences(
        [
          { ...base, reason: OwnAccount, companyName: 'Hoàn Long' },
          { ...base, reason: CodeUnknown },
          { ...base, reason: ChoicesDiffer, accountCode: null },
          { ...base, reason: LookupKept, misaAccountCode: '1121', accountCode: '1111' },
        ],
        t,
      ),
    ).toEqual([
      'Tài khoản 64171 là tài khoản riêng của Hoàn Long nên không lưu vào bảng tra. Lựa chọn chỉ dùng cho lần nhập này',
      'Tài khoản MISA cũ 6422 không có trong danh mục 118 tài khoản nên không lưu vào bảng tra. Lựa chọn chỉ dùng cho lần nhập này',
      'Các dòng của tài khoản MISA cũ 6422 chọn tài khoản Finny khác nhau nên không lưu vào bảng tra. Lựa chọn chỉ dùng cho lần nhập này',
      'Bảng tra đã có tài khoản Finny cho tài khoản MISA cũ 1121 nên không ghi đè. Lựa chọn 1111 chỉ dùng cho lần nhập này',
    ]);
  });
});

describe('composeReminderSentences of a cell both sides take (1426-q5)', () => {
  it('asks to correct the draft when the two sides differ', () => {
    const accounts = { debitAccountCode: '6427', creditAccountCode: '6417' };
    const review = {
      duplicates: [],
      reminders: [
        {
          rowNo: 2,
          code: EEntryImportReminderCode.DepartmentOnBothSides,
          params: { ...accounts, departmentCode: 'KT' },
        },
        {
          rowNo: 3,
          code: EEntryImportReminderCode.ExpenseItemOnBothSides,
          params: { ...accounts, name: 'Thuê văn phòng' },
        },
      ],
      unusedValues: [],
    };
    expect(composeReminderSentences(review, context).map(({ text }) => text)).toEqual([
      'Dòng 2 của tệp: bên Nợ 6427 và bên Có 6417 cùng nhận phòng ban KT. Hãy sửa ở bút toán Nháp nếu hai bên khác nhau',
      'Dòng 3 của tệp: bên Nợ 6427 và bên Có 6417 cùng nhận hạng mục chi phí Thuê văn phòng. Hãy sửa ở bút toán Nháp nếu hai bên khác nhau',
    ]);
  });
});
