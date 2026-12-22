import { EApiErrorCode, EApprovalBlockedAction, EApprovalTargetType } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';

import { findPolicyErrorText } from './policy-error-text';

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
});
