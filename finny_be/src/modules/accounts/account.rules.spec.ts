import {
  EAccountType,
  ECatalogStatus,
  EManualControlLevel,
  IAccountListFilter,
} from '@finny/shared';
import {
  composePostableIds,
  filterAccountTree,
  hasParentCodePrefix,
  inheritTracking,
  isLooserControl,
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

describe('isLooserControl (3b, QT-81)', () => {
  it('R15: Free under Sensitive is looser', () => {
    expect(isLooserControl(EManualControlLevel.Free, EManualControlLevel.Sensitive)).toBe(true);
  });

  it('R15: Blocked under Sensitive is stricter, so allowed', () => {
    expect(isLooserControl(EManualControlLevel.Blocked, EManualControlLevel.Sensitive)).toBe(false);
  });

  it('the same level is allowed', () => {
    expect(isLooserControl(EManualControlLevel.Sensitive, EManualControlLevel.Sensitive)).toBe(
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

  it('H04: each filter keeps only the rows that meet it', () => {
    expect(ids({ type: EAccountType.Asset })).toEqual(['131', '136', '1388', '13881']);
    expect(ids({ status: ECatalogStatus.Inactive })).toEqual(['6428']);
    expect(ids({ isPostable: false })).toEqual(['641', '642', '1388']);
    expect(ids({ postingLocked: true })).toEqual(['136']);
    expect(ids({ ownOnly: true })).toEqual(['13881']);
  });

  it('E04: nothing matches', () => {
    expect(ids({ q: 'khongtontai' })).toEqual([]);
  });
});
