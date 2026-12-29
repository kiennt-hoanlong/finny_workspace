import { EApiErrorCode, EAuditObjectType } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';
import { partnerBankAccountFixture } from '@/test-utils';

import {
  getAddedAccountLock,
  getBankAccountEnding,
  getBankAccountErrorText,
} from './bank-account-format';

const i18n = createI18n('vi');
const t = i18n.getFixedT('vi', 'partner');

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

describe('getAddedAccountLock (QT-07 b, e)', () => {
  const notDefault = { ...partnerBankAccountFixture, isDefault: false };

  it.each([
    ['the first account', [], 'first'],
    ['one beside accounts out of use', [{ ...notDefault, isActive: false }], 'noDefault'],
    ['one beside accounts a merge moved over', [notDefault], 'noDefault'],
    ['no account beside a default one', [partnerBankAccountFixture, notDefault], undefined],
  ])('makes %s the default whatever the box says', (_case, accounts, lock) => {
    expect(getAddedAccountLock(accounts)).toBe(lock);
  });
});

describe('getBankAccountErrorText', () => {
  const tCommon = i18n.getFixedT('vi', 'common');

  it('says who deleted the account meanwhile (MSG-CHUNG-10)', () => {
    const account = [EAuditObjectType.PartnerBankAccount, 'Vietcombank', '7890'];
    const refusal = new ApiError(409, '', {
      code: EApiErrorCode.RecordRemoved,
      mentions: [...account, 'Trần Thị Bình', '', '2027-01-12T03:05:00.000Z'],
    });

    expect(getBankAccountErrorText(refusal, 'change', t, tCommon)).toBe(
      'Tài khoản Vietcombank, số cuối 7890 đã được Trần Thị Bình xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
  });

  it('keeps the words of the rule that an inactive account is never the default', () => {
    const refusal = new ApiError(409, '', { code: EApiErrorCode.PartnerBankAccountInactive });

    expect(getBankAccountErrorText(refusal, 'change', t, tCommon)).toBe(t('bank.error.inactive'));
  });
});
