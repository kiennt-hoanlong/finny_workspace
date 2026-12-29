import { findDefaultAccountCode, toAppliedAccountCodes } from './partner-account.rules';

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
