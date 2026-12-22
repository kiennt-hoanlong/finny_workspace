import { EApiErrorCode, ECatalogStatus } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';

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

  it('E28 an inactive company is read only', () => {
    expect(textOf(refusal(EApiErrorCode.CompanyInactive, [], 403))).toBe(
      'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ công ty hoạt động lại',
    );
  });
});
