import { EApiErrorCode, ECompanyRole } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';
import { partnerBankAccountFixture } from '@/test-utils';

import {
  getBankAccountEnding,
  getBankAccountErrorText,
  nameBankAccount,
} from './bank-account-format';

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

  it('names an account at "Ngân hàng nước ngoài" by the bank typed in (QT-27.1 d)', () => {
    const account = {
      ...partnerBankAccountFixture,
      foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEFF' },
      accountNo: 'DE89370400440532013000',
    };

    expect(t('bank.deleteTitle', getBankAccountEnding(account))).toBe(
      'Xóa tài khoản Deutsche Bank, số cuối 3000?',
    );
  });
});

describe('getBankAccountErrorText', () => {
  const context = {
    record: nameBankAccount(partnerBankAccountFixture, t),
    command: 'change',
  } as const;

  it('says who saved the account meanwhile, in what role and when (MSG-CHUNG-02)', () => {
    const refusal = new ApiError(409, '', {
      code: EApiErrorCode.ChangedSinceRead,
      mentions: ['Trần Thị Bình', ECompanyRole.Accountant, '2027-01-12T03:05:00.000Z'],
    });

    expect(getBankAccountErrorText(refusal, context, t)).toBe(
      'Tài khoản Vietcombank, số cuối 7890 đã được Trần Thị Bình, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says who deleted the account meanwhile (MSG-CHUNG-10)', () => {
    const refusal = new ApiError(409, '', {
      code: EApiErrorCode.PartnerBankAccountRemoved,
      mentions: ['Trần Thị Bình', '', '2027-01-12T03:05:00.000Z'],
    });

    expect(getBankAccountErrorText(refusal, context, t)).toBe(
      'Tài khoản Vietcombank, số cuối 7890 đã được Trần Thị Bình xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
  });

  it('keeps the words of the rule that an inactive account is never the default', () => {
    const refusal = new ApiError(409, '', { code: EApiErrorCode.PartnerBankAccountInactive });

    expect(getBankAccountErrorText(refusal, context, t)).toBe(t('bank.error.inactive'));
  });
});
