import { EPartnerRole } from '@finny/shared';
import {
  findAccountMoves,
  findDefaultAccountCode,
  isLeftBehind,
  toAppliedAccountCodes,
} from './partner-account.rules';

const CUSTOMER = { isCustomer: true, isSupplier: false };
const SUPPLIER = { isCustomer: false, isSupplier: true };

describe('the accounts of the debts with a partner at a company (FIN-03 QT-10 a)', () => {
  it('are those the company set, each side by itself, else 131 and 331', () => {
    expect(toAppliedAccountCodes(null)).toEqual({
      receivableAccountCode: '131',
      payableAccountCode: '331',
    });
    expect(
      toAppliedAccountCodes({ receivableAccountCode: '1311', payableAccountCode: null }),
    ).toEqual({ receivableAccountCode: '1311', payableAccountCode: '331' });
  });

  it.each([
    ['a customer, of what it owes', CUSTOMER, '1311', '131'],
    ['a supplier, of what it is owed', SUPPLIER, '3311', '331'],
  ])('start a line of %s', (_case, partner, ofCompany, byDefault) => {
    const saved = { receivableAccountCode: '1311', payableAccountCode: '3311' };
    expect(findDefaultAccountCode(partner, saved)).toBe(ofCompany);
    expect(findDefaultAccountCode(partner, undefined)).toBe(byDefault);
  });

  it('start none of a partner that is both, or neither', () => {
    expect(findDefaultAccountCode({ isCustomer: true, isSupplier: true }, null)).toBeNull();
    expect(findDefaultAccountCode({ isCustomer: false, isSupplier: false }, null)).toBeNull();
  });
});

describe('leaving an account the partner has a balance on (FIN-03 UC 4.7 3d)', () => {
  const NONE = { receivableAccountCode: null, payableAccountCode: null };

  it('is moving from the account that applied to the one that will, each side by itself', () => {
    const saved = { receivableAccountCode: '1311', payableAccountCode: '3311' };
    expect(findAccountMoves(null, saved)).toEqual([
      { code: EPartnerRole.Customer, from: '131', to: '1311' },
      { code: EPartnerRole.Supplier, from: '331', to: '3311' },
    ]);
    expect(findAccountMoves(saved, { ...saved, payableAccountCode: null })).toEqual([
      { code: EPartnerRole.Supplier, from: '3311', to: '331' },
    ]);
  });

  it('is none while the same account applies, typed or by default', () => {
    expect(findAccountMoves(null, NONE)).toEqual([]);
    expect(findAccountMoves(NONE, { ...NONE, receivableAccountCode: '131' })).toEqual([]);
  });

  it.each([
    ['on the account left', '131', '1311', ['131'], true],
    ['on another one under it', '131', '1311', ['1312'], true],
    ['only on the one moved to', '131', '1311', ['1311', '13111'], false],
    ['on the one left for the one above it', '1311', '131', ['1311'], true],
    ['on accounts of the other side', '131', '1311', ['331', '1388'], false],
    ['on none', '131', '1311', [], false],
  ])('with a balance %s', (_case, from, to, openAccountCodes, isLeft) => {
    expect(isLeftBehind({ from, to }, openAccountCodes)).toBe(isLeft);
  });
});
