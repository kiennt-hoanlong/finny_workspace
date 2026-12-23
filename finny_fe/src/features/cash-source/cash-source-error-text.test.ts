import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';

import { getCashSourceErrorText } from './cash-source-error-text';

const i18n = createI18n('vi');

const textOf = (code: EApiErrorCode, mentions: string[] = []) =>
  getCashSourceErrorText(new ApiError(409, 'English', { code, mentions }), {
    t: i18n.getFixedT('vi', 'cashSource'),
    tApproval: i18n.getFixedT('vi', 'approval'),
    tAccount: i18n.getFixedT('vi', 'account'),
    tCommon: i18n.getFixedT('vi', 'common'),
    companyName: 'Hoàn Long',
    isAdministrator: false,
  });

describe('getCashSourceErrorText (UC 4.16, luồng sửa)', () => {
  it('R92 1a names the locked field', () => {
    expect(textOf(EApiErrorCode.CashSourceFieldLocked, ['VCB-HL', 'accountNumber'])).toBe(
      'Nguồn tiền đã được Tổng giám đốc xác nhận nên không sửa được Số tài khoản. Hãy thêm nguồn tiền mới nếu cần',
    );
  });

  it('R93 1c keeps the code', () => {
    expect(textOf(EApiErrorCode.CashSourceCodeLocked)).toBe(
      'Mã nguồn tiền không sửa được. Hãy thêm nguồn tiền mới nếu cần mã khác',
    );
  });
});
