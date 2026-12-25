import {
  EAccountDueDateSource,
  EAccountPostingBlock,
  EAccountTermSplit,
  EAccountType,
  ECatalogStatus,
  ECatalogStatusFilter,
  EManualControlLevel,
  IAccountListFilter,
  isLooserControlLevel,
} from '@finny/shared';
import {
  composePostableIds,
  filterAccountTree,
  findAccountPostingBlock,
  findRaisedChildren,
  splitRaisedCodes,
  hasParentCodePrefix,
  inheritReportAttributes,
  inheritTracking,
  TFilterableAccount,
} from './account.rules';

const HL = 'company-hl';
const MD = 'company-md';

const account = (
  id: string,
  parentId: string | null,
  companyId: string | null = null,
  code = id,
): { id: string; code: string; parentId: string | null; companyId: string | null } => ({
  id,
  code,
  parentId,
  companyId,
});

describe('composePostableIds (QT-07, QT-64)', () => {
  it('H02: an own child stops its parent being postable at its company only', () => {
    const accounts = [account('1388', null), account('13881', '1388', HL)];

    expect(composePostableIds(accounts, HL)).toEqual(new Set(['13881']));
    expect(composePostableIds(accounts, MD)).toEqual(new Set(['1388']));
  });

  it('H07: a shared child stops its parent being postable at every company', () => {
    const accounts = [account('6427', null), account('64271', '6427')];

    expect(composePostableIds(accounts, HL)).toEqual(new Set(['64271']));
    expect(composePostableIds(accounts, MD)).toEqual(new Set(['64271']));
  });

  it('E05: 4111 stays postable with children', () => {
    const accounts = [account('4111', null), account('41111', '4111'), account('41112', '4111')];

    expect(composePostableIds(accounts, HL)).toEqual(new Set(['4111', '41111', '41112']));
  });

  it('E06: an inactive child still stops its parent being postable', () => {
    // Status is not an input: every child counts, whatever its status.
    const accounts = [account('6417', null), account('64171', '6417', HL)];

    expect(composePostableIds(accounts, HL).has('6417')).toBe(false);
  });
});

describe('findAccountPostingBlock', () => {
  const OPEN = { isPostable: true, status: ECatalogStatus.Active, postingLocked: false };

  it('lets a line go to an active leaf account that is not locked', () => {
    expect(findAccountPostingBlock(OPEN)).toBeNull();
  });

  it.each([
    [{ ...OPEN, isPostable: false }, EAccountPostingBlock.NotLeaf],
    [{ ...OPEN, status: ECatalogStatus.Inactive }, EAccountPostingBlock.Inactive],
    [{ ...OPEN, postingLocked: true }, EAccountPostingBlock.PostingLocked],
  ])('refuses %j as %s', (account, block) => {
    expect(findAccountPostingBlock(account)).toBe(block);
  });

  it('names the parent first when the account is also out of use and locked', () => {
    const account = { isPostable: false, status: ECatalogStatus.Inactive, postingLocked: true };

    expect(findAccountPostingBlock(account)).toBe(EAccountPostingBlock.NotLeaf);
  });
});

describe('hasParentCodePrefix (4f, QT-05 d)', () => {
  it('accepts a longer code that starts with the parent code', () => {
    expect(hasParentCodePrefix('64171', '6417')).toBe(true);
  });

  it('R10: refuses a code that does not start with the parent code', () => {
    expect(hasParentCodePrefix('64281', '6417')).toBe(false);
  });

  it('refuses the parent code itself', () => {
    expect(hasParentCodePrefix('6417', '6417')).toBe(false);
  });
});

describe('findRaisedChildren (issue #5, QT-81 c)', () => {
  const node = (id: string, parentId: string | null, manualControlLevel: EManualControlLevel) => ({
    id,
    code: id,
    parentId,
    manualControlLevel,
  });
  const rows = [
    node('6417', null, EManualControlLevel.Free),
    node('64172', '6417', EManualControlLevel.Free),
    node('64171', '6417', EManualControlLevel.Sensitive),
    node('641711', '64171', EManualControlLevel.Free),
    node('64173', '6417', EManualControlLevel.Blocked),
    node('6427', null, EManualControlLevel.Free),
  ];

  it('H18: every account below that is looser than the new level, by code', () => {
    expect(
      findRaisedChildren(rows, '6417', EManualControlLevel.Blocked).map(({ code }) => code),
    ).toEqual(['64171', '641711', '64172']);
  });

  it('H18: one as strict or stricter keeps its level', () => {
    expect(
      findRaisedChildren(rows, '6417', EManualControlLevel.Sensitive).map(({ code }) => code),
    ).toEqual(['641711', '64172']);
  });

  it('E12: a looser level raises nothing', () => {
    expect(findRaisedChildren(rows, '64171', EManualControlLevel.Free)).toEqual([]);
  });
});

describe('splitRaisedCodes (issue #14)', () => {
  const raised = [
    { code: '13881', companyId: HL },
    { code: '13882', companyId: MD },
    { code: '13889', companyId: null },
  ];

  it('H20: names the shared accounts and those of a company the reader sees, counts the rest', () => {
    expect(splitRaisedCodes(raised, new Set([HL]))).toEqual({
      codes: ['13881', '13889'],
      otherCompanyCount: 1,
    });
  });

  it('H20: whoever sees both companies reads every code', () => {
    expect(splitRaisedCodes(raised, new Set([HL, MD]))).toEqual({
      codes: ['13881', '13882', '13889'],
      otherCompanyCount: 0,
    });
  });
});

describe('isLooserControlLevel (3b, QT-81)', () => {
  it('R15: Free under Sensitive is looser', () => {
    expect(isLooserControlLevel(EManualControlLevel.Free, EManualControlLevel.Sensitive)).toBe(
      true,
    );
  });

  it('R15: Blocked under Sensitive is stricter, so allowed', () => {
    expect(isLooserControlLevel(EManualControlLevel.Blocked, EManualControlLevel.Sensitive)).toBe(
      false,
    );
  });

  it('the same level is allowed', () => {
    expect(isLooserControlLevel(EManualControlLevel.Sensitive, EManualControlLevel.Sensitive)).toBe(
      false,
    );
  });
});

describe('inheritTracking (QT-08)', () => {
  it('keeps every dimension the parent has on, and adds the ones asked for', () => {
    const parent = {
      tracksPartner: true,
      tracksForeignCurrency: false,
      requiresEmployee: false,
      requiresDepartment: true,
      requiresProject: false,
      requiresExpenseItem: false,
      requiresCashSource: false,
    };

    expect(inheritTracking(parent, { tracksPartner: false, requiresProject: true })).toEqual({
      ...parent,
      requiresProject: true,
    });
  });
});

describe('inheritReportAttributes (UC 4.2 bước 2, Bảng 4.5 trường 6)', () => {
  it('H03, E06 takes the three from the parent, and nothing else of it', () => {
    const attributes = {
      termSplit: EAccountTermSplit.SplitWithCashEquivalent,
      balanceBySubAccount: true,
      dueDateSource: EAccountDueDateSource.TermDepositList,
    };

    expect(inheritReportAttributes({ ...attributes, code: '1281' } as typeof attributes)).toEqual(
      attributes,
    );
  });

  it('E07 gives an account without a parent the values of the columns', () => {
    expect(inheritReportAttributes(null)).toEqual({
      termSplit: EAccountTermSplit.None,
      balanceBySubAccount: false,
      dueDateSource: null,
    });
  });
});

describe('filterAccountTree (UC 4.1 bước 1, 3, 4)', () => {
  const row = (
    id: string,
    parentId: string | null,
    rest: Partial<TFilterableAccount> = {},
  ): TFilterableAccount => ({
    id,
    parentId,
    code: id,
    name: `Tài khoản ${id}`,
    nameEn: null,
    type: EAccountType.Expense,
    status: ECatalogStatus.Active,
    isPostable: true,
    postingLocked: false,
    isOwn: false,
    ...rest,
  });
  const chart = [
    row('641', null, { isPostable: false, name: 'Chi phí bán hàng' }),
    row('6417', '641', { name: 'Chi phí dịch vụ mua ngoài' }),
    row('642', null, { isPostable: false, name: 'Chi phí quản lý doanh nghiệp' }),
    row('6427', '642', { name: 'Chi phí dịch vụ mua ngoài', nameEn: 'Outside services' }),
    row('6428', '642', { status: ECatalogStatus.Inactive, name: 'Chi phí bằng tiền khác' }),
    row('131', null, { type: EAccountType.Asset, name: 'Phải thu của khách hàng' }),
    row('136', null, { type: EAccountType.Asset, postingLocked: true, name: 'Phải thu nội bộ' }),
    row('1388', null, { type: EAccountType.Asset, isPostable: false, name: 'Phải thu khác' }),
    row('13881', '1388', { type: EAccountType.Asset, isOwn: true, name: 'Phải thu riêng' }),
  ];
  const ids = (filter: IAccountListFilter): string[] =>
    filterAccountTree(chart, filter).map(({ id }) => id);

  it('H01: active accounts only by default', () => {
    expect(ids({})).not.toContain('6428');
  });

  it('H03: finds without accents or case and keeps the parents', () => {
    expect(ids({ q: 'CHI PHI DICH VU' })).toEqual(['641', '6417', '642', '6427']);
  });

  it('H03: finds by code and by English name', () => {
    expect(ids({ q: '64' })).toEqual(['641', '6417', '642', '6427']);
    expect(ids({ q: 'outside' })).toEqual(['642', '6427']);
  });

  it('H26, R26: every status with ALL; without a status, active accounts only', () => {
    expect(ids({ status: ECatalogStatusFilter.All, type: EAccountType.Expense })).toEqual([
      '641',
      '6417',
      '642',
      '6427',
      '6428',
    ]);
    expect(ids({ type: EAccountType.Expense })).not.toContain('6428');
  });

  it('H04: each filter keeps only the rows that meet it, and their parents', () => {
    expect(ids({ type: EAccountType.Asset })).toEqual(['131', '136', '1388', '13881']);
    expect(ids({ status: ECatalogStatus.Inactive })).toEqual(['642', '6428']);
    expect(ids({ isPostable: false })).toEqual(['641', '642', '1388']);
    expect(ids({ postingLocked: true })).toEqual(['136']);
  });

  it('US-12 H27: a filter keeps the parents of a row it finds', () => {
    expect(ids({ ownOnly: true })).toEqual(['1388', '13881']);
  });

  it('US-12 E66: a filter with a search keeps only what meets both, and its parents', () => {
    expect(ids({ ownOnly: true, q: '1388' })).toEqual(['1388', '13881']);
    expect(ids({ ownOnly: true, q: '6417' })).toEqual([]);
  });

  it('US-12 E67: no parent is left alone when a filter finds nothing', () => {
    expect(ids({ ownOnly: true, type: EAccountType.Expense })).toEqual([]);
  });

  it('US-12 E68: a search of spaces only is no search', () => {
    expect(ids({ type: EAccountType.Expense, q: '   ' })).toEqual(['641', '6417', '642', '6427']);
  });

  it('E04: nothing matches', () => {
    expect(ids({ q: 'khongtontai' })).toEqual([]);
  });
});
