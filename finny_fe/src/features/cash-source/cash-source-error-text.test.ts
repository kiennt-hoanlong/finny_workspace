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

  it('R100 3a names the code and the company (MSG-CHUNG-24)', () => {
    expect(textOf(EApiErrorCode.CashSourceCodeTaken, ['TCB-USD', 'Mindra'])).toBe(
      'Mã nguồn tiền TCB-USD đã có ở Mindra. Hãy nhập mã nguồn tiền khác',
    );
  });

  it('R101 3o asks for a detailed account in use (MSG-CHUNG-54)', () => {
    expect(textOf(EApiErrorCode.CashSourceAccountUnusable, ['11218'])).toBe(
      'Tài khoản 11218 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng',
    );
  });

  it('R51f, FIN-21 6a: "Dùng lại" and the confirmation keep their own sentences', () => {
    expect(textOf(EApiErrorCode.CashSourceReactivateAccountUnusable, ['TCB-HL', '1121'])).toBe(
      'Chưa dùng lại được nguồn tiền TCB-HL: tài khoản 1121 đã ngừng dùng hoặc không còn được hạch toán. Hãy dùng lại tài khoản 1121 trước',
    );
    expect(textOf(EApiErrorCode.ApprovalAccountUnusable, ['1121'])).toContain(
      'tài khoản 1121 đã ngừng dùng hoặc không còn được hạch toán',
    );
  });

  it('R97 the working company changed under the form (mục 2.3 dòng 9)', () => {
    expect(textOf(EApiErrorCode.WorkingCompanyChanged)).toBe(
      'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
    );
  });

  it('R93 1c keeps the code', () => {
    expect(textOf(EApiErrorCode.CashSourceCodeLocked)).toBe(
      'Mã nguồn tiền không sửa được. Hãy thêm nguồn tiền mới nếu cần mã khác',
    );
  });
});
