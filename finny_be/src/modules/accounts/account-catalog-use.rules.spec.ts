import { EApiErrorCode, ECatalogStatus, EEntryLineRole } from '@finny/shared';
import { findDefaultAccountUse, findSampleEntryUse } from './account-catalog-use.rules';

const { Active, Inactive } = ECatalogStatus;
const HL = 'company-hl';
const CX = 'company-cx';

describe('findSampleEntryUse (UC 4.2 nhánh 1c)', () => {
  it('H19 names the active entries using the account', () => {
    expect(
      findSampleEntryUse('6427', [
        { code: 'NV060', status: Active },
        { code: 'NV062', status: Inactive },
        { code: 'NV014', status: Active },
      ]),
    ).toEqual({
      code: EApiErrorCode.AccountUsedBySampleEntry,
      mentions: ['6427', 'NV060', 'NV014'],
    });
  });

  it('E23 lets an account only stopped entries use be stopped', () => {
    expect(findSampleEntryUse('6427', [{ code: 'NV062', status: Inactive }])).toBeNull();
  });
});

describe('findDefaultAccountUse (UC 4.2 nhánh 1c)', () => {
  const row = (overrides = {}) => ({
    companyId: null as string | null,
    voucherTypeName: 'Phiếu chi' as string | null,
    lineRole: EEntryLineRole.Cash,
    status: Active,
    ...overrides,
  });

  it('H20 names the active rows as voucher type and line role', () => {
    expect(
      findDefaultAccountUse('1111', [row(), row({ voucherTypeName: null })], new Set([HL])),
    ).toEqual({
      code: EApiErrorCode.AccountUsedByDefaultAccount,
      mentions: ['1111', 'Phiếu chi|CASH', '|CASH'],
    });
  });

  it('E23 lets an account only stopped rows use be stopped', () => {
    expect(findDefaultAccountUse('1111', [row({ status: Inactive })], new Set())).toBeNull();
  });

  it('E24 only counts the rows when one is of a company the viewer cannot see', () => {
    expect(
      findDefaultAccountUse('331', [row({ companyId: CX }), row({ companyId: HL })], new Set([HL])),
    ).toEqual({ code: EApiErrorCode.AccountUsedByDefaultAccount, mentions: ['331', '2'] });
  });
});
