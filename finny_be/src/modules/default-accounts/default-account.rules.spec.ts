import {
  EApiErrorCode,
  ECatalogStatus,
  ECatalogStatusFilter,
  EDefaultAccountScope,
  EEntryLineRole,
  EEntrySide,
} from '@finny/shared';
import {
  compareDefaultAccounts,
  findAccountConflict,
  findMissingField,
  findStatusConflict,
  findVoucherTypeConflict,
  IDefaultAccountOrderFacts,
  matchesDefaultAccountQuery,
} from './default-account.rules';

const { Shared, Company } = EDefaultAccountScope;
const { Active, Inactive } = ECatalogStatus;
const HL = 'company-hl';

describe('findMissingField (3b, in the order of the form)', () => {
  const input = { lineRole: EEntryLineRole.Cash, side: EEntrySide.Debit, accountId: 'a1' };

  it('H13 accepts a full row', () => {
    expect(findMissingField(input)).toBeNull();
  });

  it.each([
    ['R30', { lineRole: null }, 'lineRole'],
    ['R31', { side: null }, 'side'],
    ['R32', { accountId: null }, 'accountId'],
  ])('%s names the empty field', (_, overrides, field) => {
    expect(findMissingField({ ...input, ...overrides })).toEqual({
      code: EApiErrorCode.DefaultAccountFieldRequired,
      mentions: [field],
    });
  });

  it('names the first empty field only', () => {
    expect(findMissingField({ lineRole: null, side: null, accountId: null })?.mentions).toEqual([
      'lineRole',
    ]);
  });
});

describe('findAccountConflict (QT-04, QT-02 b)', () => {
  const account = (overrides = {}) => ({
    code: '1111',
    companyId: null as string | null,
    isActive: true,
    isKept: false,
    ...overrides,
  });

  it('H13, E19 take a shared account in either scope', () => {
    expect(findAccountConflict(Shared, HL, account())).toBeNull();
    expect(findAccountConflict(Company, HL, account())).toBeNull();
  });

  it('H14 takes an account of the working company in its own row', () => {
    expect(findAccountConflict(Company, HL, account({ companyId: HL }))).toBeNull();
  });

  it('R34, R37 refuse an account of a company in a shared row, naming it', () => {
    expect(findAccountConflict(Shared, HL, account({ code: '64279', companyId: HL }))).toEqual({
      code: EApiErrorCode.DefaultAccountAccountNotAllowed,
      mentions: ['64279'],
    });
  });

  it('R35 refuses an account of another company', () => {
    expect(findAccountConflict(Company, HL, account({ companyId: 'company-md' }))).not.toBeNull();
  });

  it('R36 refuses a stopped account chosen anew, keeps the one the row has', () => {
    expect(findAccountConflict(Shared, HL, account({ isActive: false }))).not.toBeNull();
    expect(findAccountConflict(Shared, HL, account({ isActive: false, isKept: true }))).toBeNull();
  });
});

describe('findVoucherTypeConflict (QT-02 b)', () => {
  it('E17 takes no voucher type, or an active one', () => {
    expect(findVoucherTypeConflict(null)).toBeNull();
    expect(findVoucherTypeConflict({ code: 'PC', isActive: true, isKept: false })).toBeNull();
  });

  it('R36 refuses a stopped one chosen anew, naming it; keeps the one the row has', () => {
    expect(findVoucherTypeConflict({ code: 'TU', isActive: false, isKept: false })).toEqual({
      code: EApiErrorCode.DefaultAccountVoucherTypeNotActive,
      mentions: ['TU'],
    });
    expect(findVoucherTypeConflict({ code: 'TU', isActive: false, isKept: true })).toBeNull();
  });
});

describe('findStatusConflict (QT-93 e)', () => {
  it('H16 lets an active row stop; R28 refuses a second command', () => {
    expect(findStatusConflict(Active, Active)).toBeNull();
    expect(findStatusConflict(Inactive, Active)).toEqual({
      code: EApiErrorCode.DefaultAccountStatusChanged,
      mentions: [Inactive],
    });
  });
});

describe('compareDefaultAccounts (4.12 bước 1)', () => {
  const row = (overrides: Partial<IDefaultAccountOrderFacts>): IDefaultAccountOrderFacts => ({
    companyId: null,
    voucherTypeCode: 'PC',
    lineRole: EEntryLineRole.Cash,
    ...overrides,
  });

  it('H12, E27 put the company rows first, then by voucher type, blank last, then line role', () => {
    const rows = [
      row({ voucherTypeCode: null }),
      row({}),
      row({ voucherTypeCode: 'PT', lineRole: EEntryLineRole.Receivable }),
      row({ voucherTypeCode: 'PT', lineRole: EEntryLineRole.Cash }),
      row({ companyId: HL, voucherTypeCode: 'PT' }),
      row({ companyId: HL, voucherTypeCode: 'PC' }),
    ];

    expect(
      [...rows]
        .sort(compareDefaultAccounts)
        .map((item) => `${item.companyId ?? '-'} ${item.voucherTypeCode ?? '-'} ${item.lineRole}`),
    ).toEqual([
      `${HL} PC CASH`,
      `${HL} PT CASH`,
      '- PC CASH',
      '- PT CASH',
      '- PT RECEIVABLE',
      '- - CASH',
    ]);
  });
});

describe('matchesDefaultAccountQuery (4.12 bước 1)', () => {
  const facts = {
    companyId: HL,
    voucherTypeId: 'vt-pc',
    lineRole: EEntryLineRole.Cash,
    status: Active,
  };

  it('H12 shows active rows by default', () => {
    expect(matchesDefaultAccountQuery(facts, {})).toBe(true);
    expect(matchesDefaultAccountQuery({ ...facts, status: Inactive }, {})).toBe(false);
    expect(
      matchesDefaultAccountQuery(
        { ...facts, status: Inactive },
        { status: ECatalogStatusFilter.All },
      ),
    ).toBe(true);
  });

  it('E26 filters by scope, voucher type and line role', () => {
    expect(matchesDefaultAccountQuery(facts, { scope: Company })).toBe(true);
    expect(matchesDefaultAccountQuery(facts, { scope: Shared })).toBe(false);
    expect(matchesDefaultAccountQuery(facts, { voucherTypeId: 'vt-pt' })).toBe(false);
    expect(matchesDefaultAccountQuery(facts, { lineRole: EEntryLineRole.Payable })).toBe(false);
  });
});
