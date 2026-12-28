import {
  EApiErrorCode,
  EApprovalBlockedAction,
  EApprovalRequestKind,
  EApprovalTargetType,
  ECompanyRole,
} from '@finny/shared';
import { CashSourceKind, CashSourceStatus } from '@prisma/client';
import {
  composeActionRefusalMentions,
  composeCodeTakenError,
  ECashSourceAction,
  findActionRefusal,
  findChangedLockedFields,
  findDraftErrors,
  findSourceLeft,
  findSourcesKeptByNonCashier,
  ICashSourceDraft,
  isEligibleCustodian,
  maskAccountNumber,
  pickWalletProvider,
} from './cash-source.rules';

const bank: ICashSourceDraft = {
  name: 'Tiền gửi Vietcombank Hoàn Long',
  kind: CashSourceKind.BANK,
  bankId: 'vcb',
  accountNumber: '0071000123456',
  currencyCode: 'VND',
  accountCode: '1121',
  minBalance: null,
  maxCashBalance: null,
};
const cash: ICashSourceDraft = {
  ...bank,
  name: 'Quỹ tiền mặt Hoàn Long',
  kind: CashSourceKind.CASH,
  bankId: null,
  accountNumber: null,
  accountCode: '1111',
  maxCashBalance: 50_000_000,
};
const codes = (draft: ICashSourceDraft) => findDraftErrors(draft).map((error) => error.code);
const fieldCodes = (draft: ICashSourceDraft) =>
  findDraftErrors(draft).map(({ field, code }) => [field, code]);

describe('cash source rules (FIN-02 UC 4.16)', () => {
  describe('findDraftErrors', () => {
    it('accepts a VND bank source on 1121 and a VND cash box on 1111 (H11, H12)', () => {
      expect(codes(bank)).toEqual([]);
      expect(codes(cash)).toEqual([]);
    });

    it('accepts an e-wallet with no bank, account number or file (QT-59 b, E13)', () => {
      expect(
        codes({ ...bank, kind: CashSourceKind.E_WALLET, bankId: null, accountNumber: null }),
      ).toEqual([]);
    });

    it('3h: no name; 3j: no account', () => {
      expect(codes({ ...bank, name: '  ' })).toEqual([EApiErrorCode.CashSourceNameRequired]);
      expect(codes({ ...bank, accountCode: null })).toEqual([
        EApiErrorCode.CashSourceAccountRequired,
      ]);
    });

    it('3b: an account out of 111 and 112, such as 131 or 1281 (R22)', () => {
      expect(codes({ ...bank, accountCode: '131' })).toEqual([
        EApiErrorCode.CashSourceAccountNotCash,
      ]);
      expect(codes({ ...bank, accountCode: '1281' })).toEqual([
        EApiErrorCode.CashSourceAccountNotCash,
      ]);
    });

    it.each([
      ['a cash box on 1121', { ...cash, accountCode: '1121' }],
      ['a bank source on 1111', { ...bank, accountCode: '1111' }],
      ['a USD bank source on 1121', { ...bank, currencyCode: 'USD' }],
      ['a VND bank source on 1122 (issue #22)', { ...bank, accountCode: '1122' }],
      ['a VND cash box on 1112 (issue #22)', { ...cash, accountCode: '1112' }],
      ['a VND bank source under 1122 (issue #22)', { ...bank, accountCode: '11221' }],
    ])('3i: %s (R23 to R25b)', (_case, draft) => {
      expect(codes(draft)).toEqual([EApiErrorCode.CashSourceAccountMismatch]);
    });

    it('accepts a USD bank source on 1122 or under it, a USD cash box on 1112 (E15, E15b)', () => {
      expect(codes({ ...bank, currencyCode: 'USD', accountCode: '1122' })).toEqual([]);
      expect(codes({ ...bank, currencyCode: 'USD', accountCode: '11221' })).toEqual([]);
      expect(codes({ ...cash, currencyCode: 'USD', accountCode: '1112' })).toEqual([]);
    });

    it.each([
      ['the bank', { bankId: null }, ['bankId']],
      ['the account number', { accountNumber: ' ' }, ['accountNumber']],
      ['both', { bankId: null, accountNumber: null }, ['bankId', 'accountNumber']],
    ])('3c: a bank source without %s is told under each field missing', (_case, over, fields) => {
      expect(fieldCodes({ ...bank, ...over })).toEqual(
        fields.map((field) => [field, EApiErrorCode.CashSourceBankRequired]),
      );
    });

    it.each([
      ['the minimum', { minBalance: -1 }, ['minBalance']],
      ['the maximum', { maxCashBalance: -1 }, ['maxCashBalance']],
      ['both', { minBalance: -1, maxCashBalance: -1 }, ['minBalance', 'maxCashBalance']],
    ])('3d: a negative amount is told under its own field: %s', (_case, over, fields) => {
      const errors = fields.map((field) => [field, EApiErrorCode.CashSourceAmountNegative]);
      expect(fieldCodes({ ...bank, ...over })).toEqual(errors);
      expect(fieldCodes({ ...cash, ...over })).toEqual(errors);
    });

    it('3d, 3e: a negative minimum does not hide the missing maximum of a cash box', () => {
      expect(fieldCodes({ ...cash, minBalance: -1, maxCashBalance: null })).toEqual([
        ['minBalance', EApiErrorCode.CashSourceAmountNegative],
        ['maxCashBalance', EApiErrorCode.CashSourceMaxBalanceRequired],
      ]);
    });

    it('3e: a cash box with no maximum, or 0; 1 is enough (R27, E12)', () => {
      expect(codes({ ...cash, maxCashBalance: null })).toEqual([
        EApiErrorCode.CashSourceMaxBalanceRequired,
      ]);
      expect(codes({ ...cash, maxCashBalance: 0 })).toEqual([
        EApiErrorCode.CashSourceMaxBalanceRequired,
      ]);
      expect(codes({ ...cash, maxCashBalance: 1 })).toEqual([]);
    });

    it('names every wrong field at once (FIN-01 mục 6 dòng 8)', () => {
      expect(
        findDraftErrors({ ...bank, name: '', bankId: null, accountCode: '131' }).map(
          ({ field }) => field,
        ),
      ).toEqual(['name', 'accountId', 'bankId']);
    });
  });

  describe('pickWalletProvider (Bảng 4.16 dòng 5)', () => {
    it('keeps the name typed only when no bank was picked', () => {
      expect(pickWalletProvider({ bankId: 'vcb', walletProvider: 'MoMo' })).toBeNull();
      expect(pickWalletProvider({ bankId: null, walletProvider: 'MoMo' })).toBe('MoMo');
    });
  });

  describe('isEligibleCustodian (QT-80, FIN-01 QT-37.2)', () => {
    const { Accountant, ChiefAccountant, Cashier, Manager } = ECompanyRole;

    it('with Được kiêm nhiệm: an accountant, a chief accountant or a cashier (H17, R31)', () => {
      expect(isEligibleCustodian([Accountant], true)).toBe(true);
      expect(isEligibleCustodian([ChiefAccountant], true)).toBe(true);
      expect(isEligibleCustodian([Cashier], true)).toBe(true);
      expect(isEligibleCustodian([Manager], true)).toBe(false);
    });

    it('without it: only a cashier (E16, R32)', () => {
      expect(isEligibleCustodian([Cashier], false)).toBe(true);
      expect(isEligibleCustodian([Accountant, ChiefAccountant], false)).toBe(false);
    });
  });

  describe('findChangedLockedFields (Sửa 1a, QT-59 f, issue #23)', () => {
    const current = {
      code: 'VCB-HL',
      kind: CashSourceKind.BANK,
      bankId: 'vcb',
      walletProvider: null,
      accountNumber: '0071000123456',
      currencyCode: 'VND',
      accountId: 'a1121',
    };

    it('locks nothing of a source never confirmed but its code', () => {
      expect(
        findChangedLockedFields(
          current,
          { ...current, code: 'VCB1-HL', accountNumber: '1' },
          false,
        ),
      ).toEqual(['code']);
    });

    it('locks the five fields once confirmed, naming only the changed ones (R40)', () => {
      expect(
        findChangedLockedFields(
          current,
          { ...current, accountNumber: '1', accountId: 'a1122' },
          true,
        ),
      ).toEqual(['accountNumber', 'accountId']);
    });

    it('lets an unchanged locked field pass', () => {
      expect(findChangedLockedFields(current, current, true)).toEqual([]);
    });
  });

  describe('findActionRefusal (QT-93 f, FIN-21 1a, 1d, issue #20, user 18/12/2026)', () => {
    const { ACTIVE, INACTIVE, PENDING } = CashSourceStatus;
    const { Edit, ChangeCustodian, Deactivate, Reactivate, Delete } = ECashSourceAction;
    const {
      CashSourceCreate,
      CashSourceCustodianChange,
      CashSourceDeactivate,
      CashSourceReactivate,
    } = EApprovalRequestKind;

    it('locks every action of a source waiting to be created (QT-37.7 c, R45)', () => {
      [Edit, ChangeCustodian, Deactivate, Delete].forEach((action) => {
        expect(findActionRefusal(PENDING, [CashSourceCreate], action)).toBe(
          EApiErrorCode.ApprovalTargetLocked,
        );
      });
    });

    it('locks every action while the custodian change waits, and refuses a second one (R44)', () => {
      expect(findActionRefusal(ACTIVE, [CashSourceCustodianChange], Edit)).toBe(
        EApiErrorCode.ApprovalTargetLocked,
      );
      expect(findActionRefusal(ACTIVE, [CashSourceCustodianChange], ChangeCustodian)).toBe(
        EApiErrorCode.ApprovalAlreadyPending,
      );
    });

    it('lets an edit and a custodian change in while the stop waits, not a delete (E24, R44b)', () => {
      expect(findActionRefusal(ACTIVE, [CashSourceDeactivate], Edit)).toBeNull();
      expect(findActionRefusal(ACTIVE, [CashSourceDeactivate], ChangeCustodian)).toBeNull();
      expect(findActionRefusal(ACTIVE, [CashSourceDeactivate], Delete)).toBe(
        EApiErrorCode.ApprovalTargetLocked,
      );
      expect(findActionRefusal(ACTIVE, [CashSourceDeactivate], Deactivate)).toBe(
        EApiErrorCode.ApprovalAlreadyPending,
      );
    });

    it('keeps an inactive source to its name, no custodian change (issue #20, R42)', () => {
      expect(findActionRefusal(INACTIVE, [], Edit)).toBeNull();
      expect(findActionRefusal(INACTIVE, [], ChangeCustodian)).toBe(
        EApiErrorCode.CashSourceInactiveLocked,
      );
      expect(findActionRefusal(INACTIVE, [CashSourceReactivate], Delete)).toBe(
        EApiErrorCode.ApprovalTargetLocked,
      );
    });

    it('refuses a status the source already has (FIN-01 mục 6 dòng 12, R46, R47)', () => {
      expect(findActionRefusal(ACTIVE, [], Reactivate)).toBe(EApiErrorCode.CashSourceStatusChanged);
      expect(findActionRefusal(INACTIVE, [], Deactivate)).toBe(
        EApiErrorCode.CashSourceStatusChanged,
      );
    });

    it('lets the usual actions in with nothing pending', () => {
      [Edit, ChangeCustodian, Deactivate, Delete].forEach((action) => {
        expect(findActionRefusal(ACTIVE, [], action)).toBeNull();
      });
      expect(findActionRefusal(INACTIVE, [], Reactivate)).toBeNull();
    });
  });

  describe('maskAccountNumber (QT-59 k)', () => {
    it('keeps the last four digits behind eight stars, whatever the length (kiểm thêm 4.16 #5)', () => {
      expect([
        maskAccountNumber('0071000124567'),
        maskAccountNumber('1234567890'),
        maskAccountNumber('12345'),
      ]).toEqual(['********4567', '********7890', '********2345']);
    });

    it('leaves a number of four digits or fewer as it is', () => {
      expect(maskAccountNumber('123')).toBe('123');
    });
  });
});

describe('findSourcesKeptByNonCashier (QT-80 d, FIN-01 QT-36b a)', () => {
  it('names the active sources whose custodian is no cashier (R82, H80)', () => {
    expect(
      findSourcesKeptByNonCashier([
        {
          name: 'Tiền mặt Mindra',
          status: CashSourceStatus.ACTIVE,
          custodianRoles: [ECompanyRole.ChiefAccountant],
        },
        {
          name: 'Quỹ phụ',
          status: CashSourceStatus.ACTIVE,
          custodianRoles: [ECompanyRole.Cashier],
        },
        {
          name: 'Quỹ cũ',
          status: CashSourceStatus.INACTIVE,
          custodianRoles: [ECompanyRole.Accountant],
        },
      ]),
    ).toEqual(['Tiền mặt Mindra']);
  });
});

describe('composeActionRefusalMentions (FIN-21 4.9 1a, 1d, MSG-CHUNG-09)', () => {
  it('names the cash source, and for 1d what was refused on it', () => {
    expect(
      composeActionRefusalMentions(
        EApiErrorCode.ApprovalAlreadyPending,
        'TM-HL',
        ECashSourceAction.Deactivate,
      ),
    ).toEqual([EApprovalTargetType.CashSource, 'TM-HL']);
    expect(
      composeActionRefusalMentions(
        EApiErrorCode.ApprovalTargetLocked,
        'TM-HL',
        ECashSourceAction.Edit,
      ),
    ).toEqual([EApprovalTargetType.CashSource, 'TM-HL', EApprovalBlockedAction.Update]);
    expect(
      composeActionRefusalMentions(
        EApiErrorCode.ApprovalTargetLocked,
        'TM-HL',
        ECashSourceAction.Delete,
      ),
    ).toEqual([EApprovalTargetType.CashSource, 'TM-HL', EApprovalBlockedAction.Delete]);
    expect(
      composeActionRefusalMentions(
        EApiErrorCode.ApprovalTargetLocked,
        'TM-HL',
        ECashSourceAction.Reactivate,
      ),
    ).toEqual([EApprovalTargetType.CashSource, 'TM-HL', EApprovalBlockedAction.ChangeStatus]);
  });

  it('other refusals keep naming the code only', () => {
    expect(
      composeActionRefusalMentions(
        EApiErrorCode.CashSourceStatusChanged,
        'TM-HL',
        ECashSourceAction.Deactivate,
      ),
    ).toEqual(['TM-HL']);
  });
});

describe('composeCodeTakenError (UC 4.16 3a, FIN-21 4.9 1a)', () => {
  it('a code waiting for the CEO names the cash source, as MSG-CHUNG-09 says it', () => {
    expect(composeCodeTakenError(true, 'VCB2-HL', 'Hoàn Long')).toEqual({
      field: 'code',
      code: EApiErrorCode.ApprovalAlreadyPending,
      mentions: [EApprovalTargetType.CashSource, 'VCB2-HL'],
    });
  });

  it('R100: a code in use is 3a, naming it and the company (MSG-CHUNG-24)', () => {
    expect(composeCodeTakenError(false, 'VCB2-HL', 'Hoàn Long')).toEqual({
      field: 'code',
      code: EApiErrorCode.CashSourceCodeTaken,
      mentions: ['VCB2-HL', 'Hoàn Long'],
    });
  });
});

describe('findSourceLeft (QT-59 g, Ngừng dùng 3a)', () => {
  it.each([
    ['settled in both', 'USD', 0, 0, null],
    [
      'E15 dong of a source in dong',
      'VND',
      12_500_000,
      0,
      { amount: 12_500_000, currencyCode: 'VND' },
    ],
    ['overdrawn', 'VND', -5_000, 0, { amount: -5_000, currencyCode: 'VND' }],
    ['H07 dollars only', 'USD', 0, 150, { amount: 150, currencyCode: 'USD' }],
    ['E16 both: the dong', 'USD', 3_800_000, 150, { amount: 3_800_000, currencyCode: 'VND' }],
  ])('%s', (_case, currencyCode, balance, foreignBalance, left) => {
    expect(findSourceLeft(currencyCode, { balance, foreignBalance })).toEqual(left);
  });
});
