import { EApiErrorCode, ECatalogStatus } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import {
  getDefaultAccountErrorField,
  getDefaultAccountErrorText,
} from './default-account-error-text';

const i18n = createI18n('vi');
const context = {
  t: i18n.getFixedT('vi', 'defaultAccount'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Hoàn Long',
  isAdministrator: false,
};

const refusal = (code: string, mentions: string[] = [], status = 409): ApiError =>
  new ApiError(status, 'English', { code, mentions });

const textOf = (error: unknown): string => getDefaultAccountErrorText(error, context);

describe('getDefaultAccountErrorText (UC 4.12)', () => {
  it('R33, E17, E20 3a, word for word', () => {
    expect(textOf(refusal(EApiErrorCode.DefaultAccountTaken))).toBe(
      'Đã có tài khoản ngầm định cho tổ hợp này. Hãy sửa dòng đã có',
    );
  });

  it.each([
    ['lineRole', 'Chưa chọn Vai trò dòng. Hãy chọn Vai trò dòng'],
    ['side', 'Chưa chọn Bên. Hãy chọn Bên'],
    ['accountId', 'Chưa nhập Tài khoản. Hãy nhập Tài khoản'],
  ])('R30 to R32 3b names the empty field %s', (field, text) => {
    const error = refusal(EApiErrorCode.DefaultAccountFieldRequired, [field], 400);
    expect([textOf(error), getDefaultAccountErrorField(error)]).toEqual([text, field]);
  });

  it('R37 names the account a row may not take, next to the account', () => {
    const error = refusal(EApiErrorCode.DefaultAccountAccountNotAllowed, ['64279']);
    expect([textOf(error), getDefaultAccountErrorField(error)]).toEqual([
      'Tài khoản 64279 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng',
      'accountId',
    ]);
  });

  it('R36 names the stopped voucher type, next to the voucher type', () => {
    const error = refusal(EApiErrorCode.DefaultAccountVoucherTypeNotActive, ['TU']);
    expect([textOf(error), getDefaultAccountErrorField(error)]).toEqual([
      'Loại chứng từ TU đã ngừng dùng. Hãy chọn loại chứng từ khác',
      'voucherTypeId',
    ]);
  });

  it('R28 a second status command says the status the row has', () => {
    expect(
      textOf(refusal(EApiErrorCode.DefaultAccountStatusChanged, [ECatalogStatus.Inactive])),
    ).toBe('Dòng tài khoản ngầm định này đã ngừng dùng. Hãy tải lại trang để xem trạng thái mới');
  });

  it('R46 says the data was not saved when Finny cannot be reached (MSG-CHUNG-34)', () => {
    const lost =
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';
    expect(getDefaultAccountErrorText(new NetworkError(), context)).toBe(lost);
    const gateway = new ApiError(502, 'English', { code: EApiErrorCode.UpstreamUnavailable });
    expect(getDefaultAccountErrorText(gateway, context)).toBe(lost);
  });

  it('E29 names the company changed in another tab: the form is opened again', () => {
    expect(textOf(refusal(EApiErrorCode.WorkingCompanyChanged))).toBe(
      'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
    );
  });

  it('E28 an inactive company is read only', () => {
    expect(textOf(refusal(EApiErrorCode.CompanyInactive, [], 403))).toBe(
      'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    );
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(getDefaultAccountErrorText(error, context)).toBe(sentence);
  });
});
