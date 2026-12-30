import { EApiErrorCode, EAuditObjectType } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError } from '@/lib';
import { partnerBankAccountFixture } from '@/test-utils';

import {
  describeBankAccountLoss,
  findDefaultMove,
  formatBankAccount,
  getAddedAccountLock,
  getBankAccountBankLabel,
  getBankAccountEnding,
  getBankAccountErrorText,
  getNextDefaultBankAccount,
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
    expect(formatBankAccount(account)).toBe('Deutsche Bank · DE89370400440532013000');
    // The table and "Sửa tài khoản" add its SWIFT code (1297-q5).
    expect(getBankAccountBankLabel(account)).toBe('Deutsche Bank (DEUTDEFF)');
    expect(getBankAccountBankLabel(partnerBankAccountFixture)).toBe('Vietcombank');
  });
});

describe('getNextDefaultBankAccount (QT-07 c, d)', () => {
  const account = partnerBankAccountFixture;
  const second = { ...account, id: 'pba-2', isDefault: false };
  const third = { ...second, id: 'pba-3' };
  const stopped = { ...account, isActive: false, isDefault: false };

  it.each([
    ['the active account added first', [account, { ...second, isActive: false }, third], 'pba-3'],
    ['the one that took the flag', [{ ...third, isDefault: true }, stopped, second], 'pba-3'],
    ['none, once no other is in use', [stopped, { ...second, isActive: false }], undefined],
  ])('is %s', (_case, accounts, next) => {
    expect(getNextDefaultBankAccount(accounts, account)?.id).toBe(next);
  });
});

describe('describeBankAccountLoss', () => {
  const other = { ...partnerBankAccountFixture, id: 'pba-2', accountNo: '4999', isDefault: false };

  it('goes by the accounts as read now, not as they were when the menu opened', () => {
    const opened = partnerBankAccountFixture;
    const now = [
      { ...other, isDefault: true },
      { ...opened, isDefault: false },
    ];

    expect(describeBankAccountLoss('deactivate', opened, [opened, other], t)).toBe(
      'Tài khoản sẽ không chọn được trên chứng từ mới. ' +
        'Vietcombank, số cuối 4999 sẽ thành tài khoản mặc định',
    );
    expect(describeBankAccountLoss('deactivate', opened, now, t)).toBe(
      'Tài khoản sẽ không chọn được trên chứng từ mới',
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

describe('findDefaultMove (UC 4.5, 3h)', () => {
  const theDefault = partnerBankAccountFixture;
  const other = { ...partnerBankAccountFixture, id: 'pba-2', isDefault: false };
  const stopped = { ...other, isActive: false };

  it.each([
    ['ticked beside the default', [theDefault, other], other, { isDefault: true }, 'save'],
    ['ticked where there is no default', [other], other, { isDefault: true }, undefined],
    ['unticked', [theDefault, other], theDefault, { isDefault: false }, undefined],
    ['given another holder', [theDefault, other], other, { accountHolder: 'B' }, undefined],
    [
      'the default, taken out of use',
      [theDefault, other],
      theDefault,
      { isActive: false },
      'deactivate',
    ],
    [
      'the default, taken out of use with no account to follow it',
      [theDefault, stopped],
      theDefault,
      { isActive: false },
      undefined,
    ],
    [
      'taken out of use beside the default',
      [theDefault, other],
      other,
      { isActive: false },
      undefined,
    ],
    ['used again where there is no default', [stopped], stopped, { isActive: true }, 'activate'],
    [
      'used again beside the default',
      [theDefault, stopped],
      stopped,
      { isActive: true },
      undefined,
    ],
  ])(
    'tells what an account %s does to the default flag',
    (_case, accounts, account, input, move) => {
      expect(findDefaultMove(accounts, account.id, input)).toBe(move);
    },
  );
});

describe('getBankAccountErrorText', () => {
  const tCommon = i18n.getFixedT('vi', 'common');

  describe('of a write that was to move the default flag too (UC 4.5, 3h)', () => {
    const failWith = (status: number) =>
      new ApiError(status, '', { code: EApiErrorCode.Internal, requestId: 'req-42' });

    it.each([
      ['save', 'Lưu tài khoản không thành công, dữ liệu chưa thay đổi. Hãy thử lại'],
      ['deactivate', 'Ngừng dùng tài khoản không thành công, dữ liệu chưa thay đổi. Hãy thử lại'],
      ['delete', 'Xóa tài khoản không thành công, dữ liệu chưa thay đổi. Hãy thử lại'],
      ['activate', 'Dùng lại tài khoản không thành công, dữ liệu chưa thay đổi. Hãy thử lại'],
    ] as const)('names what was undone: %s (MSG-CHUNG-36)', (move, text) => {
      expect(getBankAccountErrorText(failWith(500), 'change', t, tCommon, move)).toBe(text);
    });

    it('does not say that nothing changed when the write was not answered in time', () => {
      expect(getBankAccountErrorText(failWith(504), 'change', t, tCommon, 'delete')).toBe(
        tCommon('error.timeout'),
      );
    });

    it('gives the code to look the failure up by when no flag was to move (MSG-CHUNG-33)', () => {
      expect(getBankAccountErrorText(failWith(500), 'change', t, tCommon)).toBe(
        'Hệ thống gặp lỗi, mã tra cứu req-42. Hãy thử lại hoặc gửi mã này cho quản trị viên',
      );
    });
  });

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
