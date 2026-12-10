import { EApiErrorCode } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';
import { partnerBankAccountFixture } from '@/test-utils';

import { getBankAccountEnding, getBankAccountErrorText } from './bank-account-format';

const t = createI18n('vi').getFixedT('vi', 'partner');

describe('getBankAccountEnding', () => {
  // A person's number comes masked to its last 4 digits (QT-34 a): it names the same account.
  it.each(['0011004567890', '*********7890'])(
    'names the account %s by its bank and its last 4 digits (QT-32 c)',
    (accountNo) => {
      expect(getBankAccountEnding({ ...partnerBankAccountFixture, accountNo })).toEqual({
        bank: 'Vietcombank',
        digits: '7890',
      });
    },
  );

  it('fills the question of UC 4.5 step 6 word for word', () => {
    expect(t('bank.deleteTitle', getBankAccountEnding(partnerBankAccountFixture))).toBe(
      'Xóa tài khoản Vietcombank, số cuối 7890?',
    );
  });
});

describe('getBankAccountErrorText', () => {
  it('leaves a save someone else made first to the common words (examples-and-nfr, row 6)', () => {
    const refusal = new ApiError(409, '', { code: EApiErrorCode.ChangedSinceRead });

    expect(getBankAccountErrorText(refusal, t)).toBe(
      'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
    );
  });
});
