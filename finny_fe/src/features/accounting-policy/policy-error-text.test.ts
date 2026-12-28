import { EApiErrorCode, EApprovalBlockedAction, EApprovalTargetType } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import {
  findApplyErrorText,
  findPolicyErrorText,
  getPolicyFieldErrorText,
  getRegulationFieldErrorText,
} from './policy-error-text';

const i18n = createI18n('vi');
const t = i18n.getFixedT('vi', 'accountingPolicy');
const tCommon = i18n.getFixedT('vi', 'common');

const locked = (mentions: string[]) =>
  new ApiError(409, 'refused', { code: EApiErrorCode.ApprovalTargetLocked, mentions });

describe('findPolicyErrorText, a parameter waiting for the CEO (FIN-21 4.9 1d)', () => {
  it('M8 names the parameter and the deed (MSG-CHUNG-09)', () => {
    expect(
      findPolicyErrorText(
        locked([EApprovalTargetType.ControlSetting, 'Hạn khóa kỳ', EApprovalBlockedAction.Update]),
        t,
        tCommon,
      ),
    ).toBe(
      'Tham số kiểm soát Hạn khóa kỳ đang có yêu cầu chờ xác nhận nên chưa sửa được. Hãy chờ kết quả hoặc rút yêu cầu đó',
    );
  });

  it('keeps its own sentence when the backend names nothing', () => {
    expect(findPolicyErrorText(locked([]), t, tCommon)).toBe(
      'Bản ghi đang chờ Tổng giám đốc xác nhận nên chưa sửa được. Hãy chờ kết quả hoặc rút yêu cầu',
    );
  });

  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(findPolicyErrorText(error, t, tCommon)).toBe(sentence);
  });
});

describe('getRegulationFieldErrorText (Quy chế bước 2)', () => {
  it('R67 3a names the number and the company (MSG-CHUNG-24)', () => {
    expect(
      getRegulationFieldErrorText(
        {
          field: 'documentNo',
          code: EApiErrorCode.RegulationDocumentNoTaken,
          mentions: ['01/2027/QC-HL', 'Hoàn Long'],
        },
        'Số văn bản',
        t,
      ),
    ).toBe('Số văn bản 01/2027/QC-HL đã có ở Hoàn Long. Hãy nhập số văn bản khác');
  });

  it('3c names the empty field', () => {
    expect(
      getRegulationFieldErrorText(
        { field: 'content', code: EApiErrorCode.FieldRequired, mentions: [] },
        'Nội dung',
        t,
      ),
    ).toBe('Chưa nhập Nội dung. Hãy nhập đủ các trường bắt buộc');
  });
});

describe('a regulation accounts rest on (Quy chế 3b, QT-34 b)', () => {
  const kept = (mentions: string[]) =>
    findPolicyErrorText(
      new ApiError(409, 'refused', {
        code: EApiErrorCode.RegulationReferencedByAccount,
        mentions,
      }),
      t,
      tCommon,
    );

  it('R09 one account', () => {
    expect(kept(['01/2027/QC-HL', '136'])).toBe(
      'Quy chế 01/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 nên không xóa được. Hãy giữ quy chế này',
    );
  });

  it('E54, R68 the first account, and how many others', () => {
    expect(kept(['02/2027/QC-HL', '136', '1'])).toBe(
      'Quy chế 02/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 và 1 tài khoản khác nên không xóa được. Hãy giữ quy chế này',
    );
    expect(kept(['01/2027/QC-HL', '136', '2'])).toBe(
      'Quy chế 01/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 và 2 tài khoản khác nên không xóa được. Hãy giữ quy chế này',
    );
  });
});

describe('getPolicyFieldErrorText (Lựa chọn bước 5)', () => {
  it('R69 a value sent too long names the choice (MSG-CHUNG-21)', () => {
    expect(
      getPolicyFieldErrorText(
        EApiErrorCode.PolicyValueTooLong,
        'Tỷ giá ghi sổ khi thu nợ, trả nợ',
        t,
      ),
    ).toBe('Tỷ giá ghi sổ khi thu nợ, trả nợ tối đa 500 ký tự. Hãy rút gọn');
  });
});

describe('findApplyErrorText (MSG-CHUNG-36)', () => {
  const failed = 'Áp dụng lựa chọn chính sách không thành công, dữ liệu chưa thay đổi. Hãy thử lại';

  it.each([
    ['with a reference code', { code: EApiErrorCode.Internal, requestId: 'E20270115-0932' }],
    ['without one', { code: EApiErrorCode.Internal }],
  ])('says nothing changed for a failure half way, %s', (_, body) => {
    expect(findApplyErrorText(new ApiError(500, 'English', body), t, tCommon)).toBe(failed);
  });

  it('says someone else did it when the year was deleted meanwhile (MSG-CHUNG-04)', () => {
    const gone = new ApiError(404, 'English', { code: EApiErrorCode.NotFound });
    expect(findApplyErrorText(gone, t, tCommon)).toBe(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
  });

  it('leaves a refusal and a lost connection to their own sentences', () => {
    expect(findApplyErrorText(new NetworkError(), t, tCommon)).toBe(tCommon('error.notSaved'));
    const applied = new ApiError(409, 'English', { code: EApiErrorCode.PolicyYearAlreadyApplied });
    expect(findApplyErrorText(applied, t, tCommon)).toBe(t('error.POLICY_YEAR_ALREADY_APPLIED'));
  });
});
