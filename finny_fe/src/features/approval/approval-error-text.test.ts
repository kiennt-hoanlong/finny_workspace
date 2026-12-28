import { EApiErrorCode, EApprovalTargetType } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';

import { findApprovalErrorText, getApprovalErrorText } from './approval-error-text';

const i18n = createI18n('vi');
const t = i18n.getFixedT('vi', 'approval');
const tCommon = i18n.getFixedT('vi', 'common');

const refusal = (code: EApiErrorCode, mentions: string[] = []) =>
  new ApiError(409, 'refused', { code, mentions });

describe('findApprovalErrorText (FIN-21 4.9, MSG-CHUNG-04 and 09)', () => {
  it('1a names the record that has a request waiting', () => {
    expect(
      findApprovalErrorText(
        refusal(EApiErrorCode.ApprovalAlreadyPending, [EApprovalTargetType.FiscalYear, '2027']),
        t,
      ),
    ).toBe(
      'Năm tài chính 2027 đang có yêu cầu chờ xác nhận nên chưa gửi yêu cầu mới được. Hãy chờ kết quả hoặc rút yêu cầu đó',
    );
  });

  it('1d names the record and the deed refused', () => {
    expect(
      findApprovalErrorText(
        refusal(EApiErrorCode.ApprovalTargetLocked, [
          EApprovalTargetType.CashSource,
          'TM-HL',
          'DELETE',
        ]),
        t,
      ),
    ).toBe(
      'Nguồn tiền TM-HL đang có yêu cầu chờ xác nhận nên chưa xóa được. Hãy chờ kết quả hoặc rút yêu cầu đó',
    );
  });

  it('US-12 E17 (FIN-02 4.16 Xác nhận 2c) names the cash source with a balance', () => {
    expect(
      findApprovalErrorText(refusal(EApiErrorCode.ApprovalCashSourceHasBalance, ['VCB2-HL']), t),
    ).toBe(
      'Không xác nhận được: nguồn tiền VCB2-HL còn số dư. Hãy từ chối yêu cầu hoặc chờ người đề nghị chuyển hết số dư',
    );
  });

  it('6f says someone else just did it', () => {
    expect(findApprovalErrorText(refusal(EApiErrorCode.ApprovalAlreadyHandled), t)).toBe(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
  });
});

describe('getApprovalErrorText', () => {
  const textOf = (error: unknown) => getApprovalErrorText(error, t, tCommon);

  it('says nothing was saved when Finny cannot be reached (MSG-CHUNG-34)', () => {
    expect(textOf(new NetworkError())).toBe(
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    );
  });

  it('keeps the sentence of FIN-01 for a company changed in another tab', () => {
    expect(textOf(refusal(EApiErrorCode.WorkingCompanyChanged))).toBe(
      'Pháp nhân đang làm việc đã đổi ở tab khác. Hãy tải lại trang',
    );
  });
});
