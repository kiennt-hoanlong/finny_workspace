import { EApiErrorCode, EApprovalTargetType } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';

import { findApprovalErrorText } from './approval-error-text';

const t = createI18n('vi').getFixedT('vi', 'approval');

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

  it('6f says someone else just did it', () => {
    expect(findApprovalErrorText(refusal(EApiErrorCode.ApprovalAlreadyHandled), t)).toBe(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
  });
});
