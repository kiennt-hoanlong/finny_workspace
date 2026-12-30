import { EApiErrorCode, EAuditObjectType, ECompanyRole } from '@finny/shared';

import { createI18n } from '@/i18n';
import {
  ApiError,
  learnWorkingCompanyMove,
  NetworkError,
  setWorkingCompanyMoveReader,
} from '@/lib';

import {
  getCommonErrorText,
  getPartnerErrorText,
  isPartnerOutOfDate,
  isPartnerRemoved,
} from './partner-error-text';

import type { TPartnerCommand } from './partner-error-text';

const i18n = createI18n('vi');
const t = i18n.getFixedT('vi', 'partner');
const tCommon = i18n.getFixedT('vi', 'common');
/** 10:05 on 12/01/2027 in Vietnam. */
const AT = '2027-01-12T03:05:00.000Z';
const WHO = ['Trần Thị Bình', ECompanyRole.Accountant, AT];
const PARTNER = [EAuditObjectType.Partner, 'DT00125', ''];

const refusal = (code: EApiErrorCode, mentions?: string[]): ApiError =>
  new ApiError(409, 'English text for logs', { code, mentions });

const textOf = (error: unknown, command: TPartnerCommand = 'save'): string =>
  getPartnerErrorText(error, command, t, tCommon);

describe('getPartnerErrorText', () => {
  it.each([
    [PARTNER, 'Đối tác DT00125'],
    [
      [EAuditObjectType.PartnerBankAccount, 'Vietcombank', '7890'],
      'Tài khoản Vietcombank, số cuối 7890',
    ],
    [
      [EAuditObjectType.PartnerCompanySetting, 'DT00125', 'Mindra'],
      'Thiết lập của DT00125 tại Mindra',
    ],
  ])('names %j, and who saved it meanwhile (MSG-CHUNG-02)', (record, name) => {
    expect(textOf(refusal(EApiErrorCode.RecordChanged, [...record, ...WHO]))).toBe(
      `${name} đã được Trần Thị Bình, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất`,
    );
  });

  it('says it was the user, in another tab (MSG-CHUNG-03)', () => {
    expect(textOf(refusal(EApiErrorCode.RecordChangedByYou, [...PARTNER, AT]))).toBe(
      'Bạn vừa đổi đối tác DT00125 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says who took an old code off meanwhile (MSG-CHUNG-10)', () => {
    const removed = refusal(EApiErrorCode.RecordRemoved, [
      'PARTNER_OLD_CODE',
      'DT00131',
      '',
      ...WHO,
    ]);

    expect(textOf(removed, 'change')).toBe(
      'Mã cũ DT00131 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
    expect(isPartnerRemoved(removed)).toBe(false);
  });

  it('says who deleted the partner, by the code it had (MSG-CHUNG-10)', () => {
    expect(textOf(refusal(EApiErrorCode.RecordRemoved, [...PARTNER, ...WHO]))).toBe(
      'Đối tác DT00125 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
  });

  it.each<[TPartnerCommand, string]>([
    ['save', 'không sửa được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    // To a merged partner, changing its account is editing it.
    ['change', 'không sửa được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['deactivate', 'không ngừng dùng được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['activate', 'không dùng lại được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['delete', 'không xóa được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['changeCode', 'không đổi mã được. Hãy làm việc này ở đối tác giữ lại DT00125'],
    ['use', 'không dùng được. Hãy dùng đối tác giữ lại DT00125'],
  ])('says what a merged partner cannot do any more: %s (MSG-CHUNG-05)', (command, end) => {
    const error = refusal(EApiErrorCode.PartnerMerged, ['DT00131', 'DT00125']);

    expect(textOf(error, command)).toBe(`Đối tác DT00131 đang ở trạng thái Đã gộp nên ${end}`);
  });

  // The pair of a merge suggestion is refused without saying which of the two was merged.
  it('says someone else changed the data when nothing names the partner kept', () => {
    expect(textOf(refusal(EApiErrorCode.PartnerMerged))).toBe(
      'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
    );
  });

  it.each([
    ['the same change made first', refusal(EApiErrorCode.DoneBySomeoneElse)],
    ['a record that is gone', new ApiError(404, '', { code: EApiErrorCode.NotFound })],
  ])('says that someone else did it: %s (MSG-CHUNG-04)', (_case, error) => {
    expect(textOf(error)).toBe('Việc này vừa được người khác làm. Hãy tải lại trang');
  });

  // Offered for deletion as one "Dùng đối tác này" added, kept since by a merge (QT-26 c) or by a
  // code change (UC 4.3 step 7).
  it.each([
    ['an alias', refusal(EApiErrorCode.PartnerAliasKept)],
    ['an old code', refusal(EApiErrorCode.PartnerOldCodeKept, ['DT00131'])],
  ])('says that the data changed when %s is one to keep by now', (_what, error) => {
    expect(textOf(error, 'change')).toBe('Dữ liệu đã được người khác thay đổi. Hãy tải lại trang');
  });

  it('names the company another tab moved to, and the one to choose again (FIN-01 4.3, 3b)', async () => {
    const removeReader = setWorkingCompanyMoveReader(async () =>
      Promise.resolve({ movedCompany: 'Mindra', tabCompany: 'Hoàn Long' }),
    );
    await learnWorkingCompanyMove();
    removeReader();
    const error = refusal(EApiErrorCode.WorkingCompanyChanged);
    error.noteKnownMove();

    expect(textOf(error)).toBe(
      'Pháp nhân đang làm việc đã đổi sang Mindra ở tab khác. Hãy chọn lại Hoàn Long trên thanh trên cùng rồi bấm Lưu lại',
    );
  });

  it('says that nothing was saved when "Lưu" got no answer (MSG-CHUNG-34)', () => {
    expect(textOf(new NetworkError())).toBe(
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    );
  });

  it('does not speak of data or of "Lưu" to someone who pressed another button', () => {
    expect(textOf(new NetworkError(), 'deactivate')).toBe(
      'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
    );
  });

  it('gives the code to look an unexpected failure up by (MSG-CHUNG-33)', () => {
    const error = new ApiError(500, '', { code: EApiErrorCode.Internal, requestId: '7f3a9c2e' });

    expect(textOf(error)).toBe(
      'Hệ thống gặp lỗi, mã tra cứu 7f3a9c2e. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    );
  });

  describe('a deletion that failed (UC 4.8 4a)', () => {
    it.each([undefined, '7f3a9c2e'])(
      'says that nothing changed, the server having undone it whole (request %s)',
      (requestId) => {
        const error = new ApiError(500, '', { code: EApiErrorCode.Internal, requestId });

        expect(textOf(error, 'delete')).toBe(
          'Xóa không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
        );
      },
    );

    it('does not say so after a timeout: the partner may be gone', () => {
      expect(textOf(new ApiError(504, '', null), 'delete')).toMatch(
        /^Máy chủ phản hồi quá lâu\. Thao tác có thể đã được thực hiện/,
      );
    });
  });
});

describe('getCommonErrorText', () => {
  it.each([
    [
      '7f3a9c2e',
      'Hệ thống gặp lỗi, mã tra cứu 7f3a9c2e. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    ],
    [undefined, 'Đã có lỗi xảy ra. Vui lòng thử lại.'],
  ])('reads the common sentence, with the code of the request (%s)', (requestId, sentence) => {
    const error = new ApiError(500, '', { code: EApiErrorCode.Internal, requestId });

    expect(getCommonErrorText(error, t)).toBe(sentence);
  });
});

describe('isPartnerRemoved', () => {
  it('tells the deletion of the partner from that of one of its accounts', () => {
    const account = [EAuditObjectType.PartnerBankAccount, 'Vietcombank', '7890'];
    const { RecordChanged, RecordRemoved } = EApiErrorCode;

    expect(isPartnerRemoved(refusal(RecordRemoved, [...PARTNER, ...WHO]))).toBe(true);
    expect(isPartnerRemoved(refusal(RecordRemoved, [...account, ...WHO]))).toBe(false);
    expect(isPartnerRemoved(refusal(RecordChanged, [...PARTNER, ...WHO]))).toBe(false);
  });
});

describe('isPartnerOutOfDate', () => {
  it.each([
    [EApiErrorCode.RecordChanged, true],
    [EApiErrorCode.RecordChangedByYou, true],
    [EApiErrorCode.RecordRemoved, true],
    [EApiErrorCode.DoneBySomeoneElse, true],
    [EApiErrorCode.PartnerMerged, true],
    [EApiErrorCode.PartnerAliasKept, true],
    [EApiErrorCode.PartnerOldCodeKept, true],
    [EApiErrorCode.NotFound, true],
    [EApiErrorCode.PartnerCodeTaken, false],
    [EApiErrorCode.Internal, false],
  ])('%s: %s', (code, isOutOfDate) => {
    expect(isPartnerOutOfDate(refusal(code))).toBe(isOutOfDate);
  });
});
