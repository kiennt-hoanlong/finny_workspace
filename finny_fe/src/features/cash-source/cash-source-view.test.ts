import {
  EApiErrorCode,
  EApprovalRequestKind,
  ECashSourceKind,
  ECashSourceStatus,
} from '@finny/shared';

import { makeCashSource } from '@/test-utils';

import {
  clampCashSourcePage,
  findRestartRefusal,
  getCashSourceActions,
  getCashSourceLabels,
  getCashSourcePage,
  getRowAfterRemoval,
  resolveCashSourcePage,
  sortCashSources,
  splitCashSourceActions,
  toCashSourceInput,
  toCashSourceValues,
} from './cash-source-view';

const ALL = { canUpdate: true, canDelete: true };

describe('getCashSourceActions (QT-93 f, plan "Khóa khi có đề nghị chờ")', () => {
  it('offers edit, custodian, stop and delete on an active source', () => {
    expect(getCashSourceActions(makeCashSource(), ALL)).toEqual({
      edit: 'enabled',
      changeCustodian: 'enabled',
      deactivate: 'enabled',
      reactivate: 'hidden',
      delete: 'enabled',
      withdraw: false,
    });
  });

  it('R45 hides everything but "Rút đề nghị" while the creation waits', () => {
    const source = makeCashSource({
      status: ECashSourceStatus.Pending,
      pendingKinds: [EApprovalRequestKind.CashSourceCreate],
      withdrawableRequestId: 'ar-1',
    });
    expect(getCashSourceActions(source, ALL)).toEqual({
      edit: 'hidden',
      changeCustodian: 'hidden',
      deactivate: 'hidden',
      reactivate: 'hidden',
      delete: 'hidden',
      withdraw: true,
    });
  });

  it('E21 while a restart waits, an inactive source edits its name only', () => {
    const source = makeCashSource({
      status: ECashSourceStatus.Inactive,
      pendingKinds: [EApprovalRequestKind.CashSourceReactivate],
    });
    expect(getCashSourceActions(source, ALL)).toMatchObject({
      edit: 'enabled',
      changeCustodian: 'hidden',
      reactivate: 'locked',
      delete: 'locked',
    });
  });

  it('R75 shows only the buttons of the cells held', () => {
    expect(
      getCashSourceActions(makeCashSource(), { canUpdate: false, canDelete: true }),
    ).toMatchObject({ edit: 'hidden', changeCustodian: 'hidden', deactivate: 'enabled' });
  });
});

describe('toCashSourceInput (Bảng 4.16 rows 5, 6, 13)', () => {
  it('drops the bank, the number and the file of a cash box', () => {
    const values = { ...toCashSourceValues(makeCashSource()), kind: ECashSourceKind.Cash };
    expect(toCashSourceInput(values, 'f-1')).toMatchObject({
      bankId: null,
      accountNumber: null,
      confirmationFileId: null,
    });
  });

  it.each([
    ['the bank picked', 'bk-1', '', { bankId: 'bk-1', walletProvider: null }],
    ['the name typed', '', ' MoMo ', { bankId: null, walletProvider: 'MoMo' }],
    ['never both', 'bk-1', 'MoMo', { bankId: 'bk-1', walletProvider: null }],
    ['neither', '', ' ', { bankId: null, walletProvider: null }],
  ])('US-21 sends of an e-wallet %s', (_case, bankId, walletProvider, sent) => {
    const values = toCashSourceValues(makeCashSource());
    const wallet = { ...values, kind: ECashSourceKind.EWallet, bankId, walletProvider };
    expect(toCashSourceInput(wallet, null)).toMatchObject(sent);
    expect(
      toCashSourceInput({ ...wallet, kind: ECashSourceKind.Bank }, null).walletProvider,
    ).toBeNull();
  });
});

describe('getRowAfterRemoval (QT-93 b)', () => {
  it('selects the row above, the one below for the first, none for the only one', () => {
    const rows = [makeCashSource({ id: 'a' }), makeCashSource({ id: 'b' })];
    expect(getRowAfterRemoval(rows, 'b')).toBe('a');
    expect(getRowAfterRemoval(rows, 'a')).toBe('b');
    expect(getRowAfterRemoval([makeCashSource({ id: 'a' })], 'a')).toBeNull();
  });
});

describe('sortCashSources and getCashSourcePage (FIN-02 mục 2.3 dòng 7, E25)', () => {
  const rows = [
    makeCashSource({ id: 'b', code: 'VCB-HL', name: 'Anh' }),
    makeCashSource({ id: 'a', code: 'TM-HL', name: 'Bình' }),
  ];

  it('sorts by the column asked, either way', () => {
    expect(sortCashSources(rows, 'code', 'asc').map(({ id }) => id)).toEqual(['a', 'b']);
    expect(sortCashSources(rows, 'name', 'asc').map(({ id }) => id)).toEqual(['b', 'a']);
    expect(sortCashSources(rows, 'name', 'desc').map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('keeps 50 rows a page, the 51st on page two', () => {
    const many = Array.from({ length: 51 }, (_, index) => makeCashSource({ id: String(index) }));
    expect(getCashSourcePage(many, 1)).toHaveLength(50);
    expect(getCashSourcePage(many, 2).map(({ id }) => id)).toEqual(['50']);
  });
});

describe('clampCashSourcePage (a page read from the URL)', () => {
  it('keeps the page within 1 and the last page', () => {
    expect(clampCashSourcePage(0, 51)).toBe(1);
    expect(clampCashSourcePage(99, 51)).toBe(2);
    expect(clampCashSourcePage(2, 51)).toBe(2);
    expect(clampCashSourcePage(3, 0)).toBe(1);
  });
});

describe('resolveCashSourcePage (QT-93 a, E26)', () => {
  const many = Array.from({ length: 120 }, (_, index) => makeCashSource({ id: String(index) }));

  it('opens the page holding the selected row when the URL names no page', () => {
    expect(resolveCashSourcePage(null, many, '75')).toBe(2);
  });

  it('keeps the page the URL names, the selected row elsewhere', () => {
    expect(resolveCashSourcePage(3, many, '75')).toBe(3);
  });

  it('opens the first page without a selected row, or one no longer listed', () => {
    expect([
      resolveCashSourcePage(null, many, null),
      resolveCashSourcePage(null, many, 'x'),
    ]).toEqual([1, 1]);
  });
});

describe('splitCashSourceActions (issue #24 phần 7: one button, the rest in "⋯")', () => {
  const base = {
    edit: 'enabled',
    changeCustodian: 'enabled',
    deactivate: 'enabled',
    reactivate: 'hidden',
    delete: 'enabled',
    withdraw: false,
  } as const;

  it('shows "Sửa" and puts the other actions in the menu, delete last', () => {
    expect(splitCashSourceActions(base)).toEqual({
      primary: { action: 'edit', state: 'enabled' },
      menu: [
        { action: 'changeCustodian', state: 'enabled' },
        { action: 'deactivate', state: 'enabled' },
        { action: 'delete', state: 'enabled' },
      ],
    });
  });

  it('shows "Rút đề nghị" to the requester, "Sửa" moving into the menu', () => {
    const split = splitCashSourceActions({ ...base, edit: 'locked', withdraw: true });
    expect([split.primary, split.menu[0]]).toEqual([
      { action: 'withdraw', state: 'enabled' },
      { action: 'edit', state: 'locked' },
    ]);
  });

  it('has no button and no menu for whoever may only view', () => {
    expect(
      splitCashSourceActions({
        ...base,
        edit: 'hidden',
        changeCustodian: 'hidden',
        deactivate: 'hidden',
        delete: 'hidden',
      }),
    ).toEqual({ primary: null, menu: [] });
  });
});

describe('getCashSourceLabels (QT-59 e)', () => {
  const { CashSourceCustodianChange, CashSourceDeactivate, CashSourceReactivate } =
    EApprovalRequestKind;

  it.each([
    [[CashSourceCustodianChange], ['pendingCustodian']],
    [[CashSourceDeactivate], ['pendingDeactivate']],
    [[CashSourceReactivate], ['pendingReactivate']],
    [
      [CashSourceDeactivate, CashSourceCustodianChange],
      ['pendingCustodian', 'pendingDeactivate'],
    ],
    [[EApprovalRequestKind.CashSourceCreate], []],
  ])('H106: %j is labelled %j', (pendingKinds, labels) => {
    expect(getCashSourceLabels(makeCashSource({ pendingKinds }))).toEqual(labels);
  });
});

describe('findRestartRefusal (Dùng lại 3a, 3b, QT-59 o)', () => {
  it.each([
    ['a currency and an account in use', true, true, null],
    [
      'R51e: the currency is out of use',
      false,
      true,
      EApiErrorCode.CashSourceReactivateCurrencyInactive,
    ],
    [
      'R51f, E102: the account may no longer be posted to',
      true,
      false,
      EApiErrorCode.CashSourceReactivateAccountUnusable,
    ],
    [
      'E103: both, the currency alone is told',
      false,
      false,
      EApiErrorCode.CashSourceReactivateCurrencyInactive,
    ],
  ])('%s', (_case, isCurrencyActive, isAccountUsable, refusal) => {
    const source = makeCashSource({
      status: ECashSourceStatus.Inactive,
      isCurrencyActive,
      isAccountUsable,
    });

    expect(findRestartRefusal(source)).toBe(refusal);
  });
});
