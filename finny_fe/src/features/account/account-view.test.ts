import {
  EAccountScope,
  EAccountType,
  EBalanceNature,
  EManualControlLevel,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';

import { createI18n } from '@/i18n';
import { makeAccount } from '@/test-utils';

import {
  composeCreateInput,
  composeRaisedList,
  composeUpdateInput,
  describeHistoryEntry,
  getAccountTreeLines,
  getChildFormDefaults,
  isCashGroupCode,
  isUnlockingAccount,
  toAccountFormValues,
} from './account-view';
import { accountCreateFormSchema, accountFormSchema } from './schemas';

describe('isCashGroupCode (Bảng 4.2 dòng 17)', () => {
  it.each([
    ['111', true],
    ['1121', true],
    ['113', false],
    ['6111', false],
  ])('%s: %s', (code, expected) => {
    expect(isCashGroupCode(code)).toBe(expected);
  });
});

describe('getAccountTreeLines', () => {
  const rows = [
    makeAccount({ id: 'a-641', code: '641', parentId: null, level: 1 }),
    makeAccount(),
    makeAccount({ id: 'a-64171', code: '64171', parentId: 'a-6417', level: 3 }),
    makeAccount({ id: 'a-642', code: '642', parentId: null, level: 1 }),
  ];

  it('indents by level and marks a row with a deeper row after it as a branch', () => {
    expect(
      getAccountTreeLines(rows, new Set()).map(({ row, kind, depth }) => [row.code, kind, depth]),
    ).toEqual([
      ['641', 'expanded', 0],
      ['6417', 'expanded', 1],
      ['64171', 'leaf', 2],
      ['642', 'leaf', 0],
    ]);
  });

  it('hides the rows under a closed account', () => {
    expect(getAccountTreeLines(rows, new Set(['a-641'])).map(({ row }) => row.code)).toEqual([
      '641',
      '642',
    ]);
  });
});

describe('getChildFormDefaults (UC 4.2 bước 2, H06)', () => {
  it('fills the form from the parent, as an own account of the working company', () => {
    expect(getChildFormDefaults(makeAccount())).toEqual({
      scope: EAccountScope.Company,
      parentId: 'a-6417',
      code: '6417',
      name: '',
      nameEn: '',
      type: EAccountType.Expense,
      balanceNature: EBalanceNature.Debit,
      tracksPartner: false,
      tracksForeignCurrency: false,
      requiresEmployee: false,
      requiresDepartment: true,
      requiresProject: false,
      requiresExpenseItem: true,
      requiresCashSource: false,
      isForeignMonetaryItem: false,
      postingLocked: false,
      manualControlLevel: EManualControlLevel.Sensitive,
    });
  });
});

describe('composeCreateInput, composeUpdateInput', () => {
  const parent = makeAccount();
  const values = { ...getChildFormDefaults(parent), code: '64171', name: 'Phí sàn', nameEn: '' };

  it('H06: a new child leaves the control level out while it is the parent one', () => {
    const input = composeCreateInput(accountCreateFormSchema.parse(values), parent);

    expect(input).toMatchObject({ code: '64171', name: 'Phí sàn', nameEn: null });
    expect(input).not.toHaveProperty('manualControlLevel');
  });

  it('H50: a new child never sends the unlock regulation, which only an edit takes', () => {
    const input = composeCreateInput(accountCreateFormSchema.parse(values), parent);

    expect(input).not.toHaveProperty('unlockRegulationId');
  });

  it('a level other than the parent one is sent', () => {
    expect(
      composeCreateInput(
        accountCreateFormSchema.parse({
          ...values,
          manualControlLevel: EManualControlLevel.Blocked,
        }),
        parent,
      ),
    ).toHaveProperty('manualControlLevel', EManualControlLevel.Blocked);
  });

  it('H08, R16: an edit sends the level only when it changed, and the lock only to lock', () => {
    const account = makeAccount({ id: 'a-64171', code: '64171', name: 'Phí sàn' });
    const edited = { ...toAccountFormValues(account), name: 'Phí sàn TMĐT', postingLocked: true };

    const input = composeUpdateInput(account, accountFormSchema.parse(edited));

    expect(input).toMatchObject({ name: 'Phí sàn TMĐT', postingLocked: true, nameEn: null });
    expect(input).not.toHaveProperty('manualControlLevel');
    expect(
      composeUpdateInput(account, accountFormSchema.parse(toAccountFormValues(account))),
    ).not.toHaveProperty('postingLocked');
  });

  it('US-01 H73: an edit goes with the version the account was read with', () => {
    const account = makeAccount({ updatedAt: '2027-01-12T03:05:00.000Z' });

    expect(
      composeUpdateInput(account, accountFormSchema.parse(toAccountFormValues(account))),
    ).toHaveProperty('expectedUpdatedAt', '2027-01-12T03:05:00.000Z');
  });

  it('H53, R60 (FIN-02 US-04): lifting the lock sends it with the regulation chosen', () => {
    const locked = makeAccount({ id: 'a-4132', code: '4132', postingLocked: true });
    const lockedValues = toAccountFormValues(locked);

    expect(
      composeUpdateInput(
        locked,
        accountFormSchema.parse({
          ...lockedValues,
          postingLocked: false,
          unlockRegulationId: 'qc-1',
        }),
      ),
    ).toMatchObject({ postingLocked: false, unlockRegulationId: 'qc-1' });
    expect(
      composeUpdateInput(
        locked,
        accountFormSchema.parse({ ...lockedValues, postingLocked: false }),
      ),
    ).toMatchObject({ postingLocked: false, unlockRegulationId: null });
    expect(isUnlockingAccount(locked, accountFormSchema.parse(lockedValues))).toBe(false);
  });
});

describe('describeHistoryEntry (UC 4.1 bước 5)', () => {
  const t = createI18n('vi').getFixedT('vi', 'account');
  const entry = {
    id: '7-0',
    occurredAt: '2027-01-05T02:15:00.000Z',
    actorName: 'Kế toán trưởng',
    parentName: null,
    followedCode: null,
    companyName: null,
    permissionCode: null,
  };

  it('H23: the first line is "Thêm tài khoản"', () => {
    expect(
      describeHistoryEntry(
        { ...entry, change: ERecordHistoryChange.Created, field: null, before: null, after: null },
        t,
      ),
    ).toBe('Thêm tài khoản');
  });

  it('H10: names the field and the levels before and after', () => {
    expect(
      describeHistoryEntry(
        {
          ...entry,
          change: ERecordHistoryChange.Updated,
          field: ERecordHistoryField.ManualControlLevel,
          before: 'FREE',
          after: 'SENSITIVE',
        },
        t,
      ),
    ).toBe('Mức kiểm soát lập tay: Tự do → Nhạy cảm');
  });

  it('H18: a level raised with the parent names it', () => {
    expect(
      describeHistoryEntry(
        {
          ...entry,
          change: ERecordHistoryChange.Updated,
          field: ERecordHistoryField.ManualControlLevel,
          before: 'FREE',
          after: 'BLOCKED',
          followedCode: '6417',
        },
        t,
      ),
    ).toBe('Mức kiểm soát lập tay: Tự do → Chặn (nâng theo 6417)');
  });

  it('a switch is Có or Không; a status change is named', () => {
    expect(
      describeHistoryEntry(
        {
          ...entry,
          change: ERecordHistoryChange.Updated,
          field: ERecordHistoryField.RequiresProject,
          before: false,
          after: true,
        },
        t,
      ),
    ).toBe('Dự án: Không → Có');
    expect(
      describeHistoryEntry(
        {
          ...entry,
          change: ERecordHistoryChange.Deactivated,
          field: null,
          before: null,
          after: null,
        },
        t,
      ),
    ).toBe('Ngừng dùng');
  });
});

describe('composeRaisedList (issue #14)', () => {
  const t = createI18n('vi').getFixedT('vi', 'account');

  it('names the codes seen, counts the rest', () => {
    expect(composeRaisedList({ codes: ['13881'], otherCompanyCount: 1 }, t)).toBe(
      '13881 và 1 tài khoản của pháp nhân khác',
    );
    expect(composeRaisedList({ codes: ['64171', '64172'], otherCompanyCount: 0 }, t)).toBe(
      '64171, 64172',
    );
    expect(composeRaisedList({ codes: [], otherCompanyCount: 2 }, t)).toBe(
      '2 tài khoản của pháp nhân khác',
    );
  });
});
