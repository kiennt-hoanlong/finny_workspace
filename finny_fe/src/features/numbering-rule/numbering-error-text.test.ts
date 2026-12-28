import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getNumberingErrorText } from './numbering-error-text';

import type { TNumberingAdvice } from './types';

const i18n = createI18n('vi');
const context = {
  t: i18n.getFixedT('vi', 'numberingRule'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Mindra',
  isAdministrator: false,
  advice: 'update' as TNumberingAdvice,
};

describe('getNumberingErrorText', () => {
  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(getNumberingErrorText(error, context)).toEqual({ field: null, text: sentence });
  });

  it('says Đổi từ ngày came after someone else changed the rule (MSG-CHUNG-04)', () => {
    const error = new ApiError(409, 'English', { code: EApiErrorCode.NumberingRuleNotLocked });
    expect(getNumberingErrorText(error, context)).toEqual({
      field: null,
      text: 'Việc này vừa được người khác làm. Hãy tải lại trang',
    });
  });
});
