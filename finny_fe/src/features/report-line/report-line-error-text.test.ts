import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getReportLineErrorFields, getReportLineErrorText } from './report-line-error-text';

const i18n = createI18n('vi');
const context = {
  t: i18n.getFixedT('vi', 'reportLine'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Hoàn Long',
  isAdministrator: false,
};
const AT = '2027-01-12T03:05:00.000Z';

const refusal = (code: string, mentions: string[] = [], status = 409): ApiError =>
  new ApiError(status, 'English', { code, mentions });

const textOf = (error: unknown): string => getReportLineErrorText(error, context);

describe('getReportLineErrorText (UC 4.5)', () => {
  it.each([
    [EApiErrorCode.ReportLineAccountTaken, [], 'Dòng này đã có trong chỉ tiêu. Hãy sửa dòng đã có'],
    [
      EApiErrorCode.ReportLineAccountMethodNotAllowed,
      ['131'],
      'Tài khoản 131 là tài khoản lưỡng tính. Hãy chọn cách lấy số chi tiết theo đối tác hoặc từng đối tượng',
    ],
    [
      EApiErrorCode.ReportLineAccountMethodNotAllowed,
      ['333', 'BY_SUB_ACCOUNT'],
      'Tài khoản 333 là tài khoản lưỡng tính. Hãy chọn cách lấy số chi tiết theo đối tác, từng đối tượng hoặc từng tài khoản chi tiết',
    ],
    [
      EApiErrorCode.ReportLineAccountContraNotTurnover,
      [],
      'Tài khoản đối ứng chỉ dùng với cách lấy số phát sinh. Hãy bỏ tài khoản đối ứng hoặc đổi cách lấy số',
    ],
    [
      EApiErrorCode.ReportLineAccountTermNotAllowed,
      ['112'],
      'Tài khoản 112 không tách kỳ hạn. Hãy chọn Không tách',
    ],
    [
      EApiErrorCode.ReportLineAccountCashEquivalent,
      ['131'],
      'Tài khoản 131 không chọn được Tương đương tiền. Hãy chọn kỳ hạn khác',
    ],
    [
      EApiErrorCode.ReportLineAccountPrivate,
      ['64171', 'Hoàn Long', 'accountId'],
      'Tài khoản 64171 là tài khoản riêng của Hoàn Long. Hãy chọn tài khoản dùng chung',
    ],
    [
      EApiErrorCode.ReportLineAccountInactive,
      ['1283', 'accountId'],
      'Tài khoản 1283 đã ngừng dùng. Hãy chọn tài khoản đang dùng',
    ],
    [
      EApiErrorCode.ReportLineAccountContraOnB01,
      [],
      'Tài khoản đối ứng chỉ dùng cho B02, B03. Hãy bỏ tài khoản đối ứng',
    ],
    [
      EApiErrorCode.ReportLineAccountCashFlowMethod,
      [],
      'Cách lấy số Theo chỉ tiêu lưu chuyển tiền trên dòng tiền chỉ dùng cho B03. Hãy chọn cách lấy số khác',
    ],
    [
      EApiErrorCode.ReportLineLocked,
      [],
      'Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên',
    ],
    [
      EApiErrorCode.ReportLineAccountSeeded,
      [],
      'Dòng gắn nạp sẵn không xóa được. Hãy sửa dòng này nếu cần đổi cách lấy số',
    ],
    [
      EApiErrorCode.ReportLineAccountChangedByYou,
      ['131', '134', AT],
      'Bạn vừa đổi dòng gắn tài khoản 131 của chỉ tiêu 134 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      EApiErrorCode.ReportLineAccountChanged,
      ['131', '134', 'Trần Thị B', '', AT],
      'Dòng gắn tài khoản 131 của chỉ tiêu 134 đã được Trần Thị B đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      EApiErrorCode.ReportLineAccountRemoved,
      ['131', '134', 'Trần Thị B', 'CHIEF_ACCOUNTANT', AT],
      'Dòng gắn tài khoản 131 của chỉ tiêu 134 đã được Trần Thị B, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    ],
  ])('says %s word for word', (code, mentions, text) => {
    expect(textOf(refusal(code, mentions))).toBe(text);
  });

  it('R03, R56 5c marks every empty field and is about the first', () => {
    const error = refusal(EApiErrorCode.ReportLineAccountFieldRequired, ['sign', 'term'], 400);
    expect(textOf(error)).toBe('Chưa chọn Dấu. Hãy chọn Dấu');
    expect(getReportLineErrorFields(error)).toEqual(['sign', 'term']);
  });

  it.each([
    [EApiErrorCode.ReportLineAccountPrivate, ['64171', 'Hoàn Long']],
    [EApiErrorCode.ReportLineAccountInactive, ['1368']],
  ])('R14, R15 marks the account %s is about, either side', (code, named) => {
    expect(getReportLineErrorFields(refusal(code, [...named, 'accountId']))).toEqual(['accountId']);
    expect(getReportLineErrorFields(refusal(code, [...named, 'contraAccountId']))).toEqual([
      'contraAccountId',
    ]);
  });

  it('R31 says a save that did not reach Finny was not saved (MSG-CHUNG-34)', () => {
    const lost =
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';
    expect(textOf(new NetworkError())).toBe(lost);
    expect(textOf(refusal(EApiErrorCode.UpstreamUnavailable, [], 502))).toBe(lost);
  });

  it('E21 says the working company changed since the form opened (2.3 dòng 9)', () => {
    expect(textOf(refusal(EApiErrorCode.WorkingCompanyChanged))).toBe(
      'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
    );
  });

  it('R25 says who lacks the cell, and the administrator, what they may not do', () => {
    expect(textOf(refusal(EApiErrorCode.PermissionDenied, [], 403))).toBe(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(textOf(error)).toBe(sentence);
  });
});
