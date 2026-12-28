import { EApiErrorCode, ECompanyRole } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getFinnyAccountErrorText, getMisaAccountErrorText } from './misa-account-error-text';

const i18n = createI18n('vi');
const context = {
  t: i18n.getFixedT('vi', 'misaAccount'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Hoàn Long',
  isAdministrator: false,
};

const refusal = (code: EApiErrorCode, mentions: string[] = [], status = 409) =>
  new ApiError(status, 'refused', { code, mentions });
const fieldRefusal = (code: EApiErrorCode, mentions: string[]) =>
  new ApiError(400, 'refused', {
    code: EApiErrorCode.FieldsRejected,
    fieldErrors: [{ field: 'finnyAccountId', code, mentions }],
  });

describe('the sentence under the account (3a, 3b)', () => {
  const textOf = (error: unknown) => getFinnyAccountErrorText(error, '5113', context.t);

  it('R04 3a names the account and one to choose instead', () => {
    expect(textOf(fieldRefusal(EApiErrorCode.MisaAccountFinnyUnusable, ['112', '1121']))).toBe(
      'Tài khoản Finny 112 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng, như 1121',
    );
  });

  it('R06, R08 3a without one to choose drops the end', () => {
    expect(textOf(fieldRefusal(EApiErrorCode.MisaAccountFinnyUnusable, ['64171']))).toBe(
      'Tài khoản Finny 64171 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng',
    );
  });

  it('R05 3a names the account on screen when the backend does not see it', () => {
    expect(textOf(fieldRefusal(EApiErrorCode.MisaAccountFinnyUnusable, []))).toBe(
      'Tài khoản Finny 5113 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng',
    );
  });

  it('R03 3b names the row', () => {
    expect(textOf(fieldRefusal(EApiErrorCode.MisaAccountFinnyRequired, ['5118']))).toBe(
      'Chưa có tài khoản Finny cho dòng 5118. Hãy chọn tài khoản Finny',
    );
  });

  it('leaves the other refusals to the dialog', () => {
    expect(textOf(refusal(EApiErrorCode.MisaAccountChanged))).toBeNull();
    expect(textOf(new NetworkError())).toBeNull();
  });
});

describe('the sentence of a refused request', () => {
  const textOf = (error: unknown) => getMisaAccountErrorText(error, context);
  const AT = '2027-01-12T03:05:00.000Z';

  it.each([
    [
      'R13 MSG-CHUNG-02',
      refusal(EApiErrorCode.MisaAccountChanged, [
        '5118',
        'Nguyễn Văn B',
        ECompanyRole.ChiefAccountant,
        AT,
      ]),
      'Dòng tra tài khoản MISA cũ 5118 đã được Nguyễn Văn B, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'R13 without one role',
      refusal(EApiErrorCode.MisaAccountChanged, ['5118', 'Nguyễn Văn B', '', AT]),
      'Dòng tra tài khoản MISA cũ 5118 đã được Nguyễn Văn B đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'R14 MSG-CHUNG-03',
      refusal(EApiErrorCode.MisaAccountChangedByYou, ['5118', AT]),
      'Bạn vừa đổi dòng tra tài khoản MISA cũ 5118 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'R16 3c',
      refusal(EApiErrorCode.PermissionDenied, [], 403),
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    ],
    [
      'R21 an inactive company',
      refusal(EApiErrorCode.CompanyInactive, [], 403),
      'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    ],
    [
      'R22 another company',
      refusal(EApiErrorCode.WorkingCompanyChanged),
      'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
    ],
    [
      'R25 nothing to export',
      refusal(EApiErrorCode.MisaAccountExportEmpty),
      'Không có dòng tra nào để xuất. Hãy đổi bộ lọc',
    ],
    [
      'R29 to R32 QT-93 h',
      refusal(EApiErrorCode.MisaAccountLocked),
      'Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên',
    ],
    [
      'R50 MSG-CHUNG-34',
      new NetworkError(),
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    ],
  ])('%s', (_, error, text) => {
    expect(textOf(error)).toBe(text);
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(textOf(error)).toBe(sentence);
  });
});
