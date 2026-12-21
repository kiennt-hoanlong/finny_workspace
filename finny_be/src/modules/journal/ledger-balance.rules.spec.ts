import {
  balanceBucket,
  composeBalanceAccountSets,
  composePartyKey,
  keepsForeignAmounts,
  partyDimensionOf,
} from './ledger-balance.rules';

const PLAIN = { tracksForeignCurrency: false, tracksPartner: false, requiresEmployee: false };

describe('balanceBucket', () => {
  it('keeps the currency of the entry on an account that follows foreign currency', () => {
    expect(balanceBucket('USD', { tracksForeignCurrency: true })).toBe('USD');
  });

  it('keeps every line of any other account under VND, a USD entry included', () => {
    expect(balanceBucket('USD', { tracksForeignCurrency: false })).toBe('VND');
  });

  it('keeps a dong entry under VND on either kind of account', () => {
    expect(balanceBucket('VND', { tracksForeignCurrency: true })).toBe('VND');
    expect(balanceBucket('VND', { tracksForeignCurrency: false })).toBe('VND');
  });
});

describe('keepsForeignAmounts', () => {
  it('counts foreign amounts only in a bucket of a foreign currency', () => {
    expect(keepsForeignAmounts('USD')).toBe(true);
    expect(keepsForeignAmounts('VND')).toBe(false);
  });
});

describe('partyDimensionOf', () => {
  it.each([
    [{ ...PLAIN, tracksPartner: true }, 'PARTNER'],
    [{ ...PLAIN, requiresEmployee: true }, 'EMPLOYEE'],
    [{ ...PLAIN, tracksPartner: true, requiresEmployee: true }, 'EMPLOYEE'],
    [PLAIN, null],
  ])('keeps the lines of %j by %s', (account, dimension) => {
    expect(partyDimensionOf(account)).toBe(dimension);
  });
});

describe('composePartyKey', () => {
  const line = { partnerId: 'partner-1', employeeId: 'employee-1' };

  it('spells the key as the CHECK of the table does', () => {
    expect(composePartyKey('PARTNER', line)).toBe('P:partner-1');
    expect(composePartyKey('EMPLOYEE', line)).toBe('E:employee-1');
  });

  it('keeps a line that names no partner by its employee (QT-12 a)', () => {
    expect(composePartyKey('PARTNER', { ...line, partnerId: null })).toBe('E:employee-1');
  });

  it('gives no key to a line that names nobody it could be kept for', () => {
    expect(composePartyKey('PARTNER', { partnerId: null, employeeId: null })).toBeNull();
    expect(composePartyKey('EMPLOYEE', { ...line, employeeId: null })).toBeNull();
  });
});

describe('composeBalanceAccountSets', () => {
  it('sorts the accounts as the statements take them', () => {
    const accounts = [
      { ...PLAIN, id: '1122', tracksForeignCurrency: true },
      { ...PLAIN, id: '131', tracksForeignCurrency: true, tracksPartner: true },
      { ...PLAIN, id: '141', requiresEmployee: true },
      { ...PLAIN, id: '6427' },
    ];

    expect(composeBalanceAccountSets(accounts)).toEqual({
      foreignCurrencyIds: ['1122', '131'],
      partnerIds: ['131'],
      employeeIds: ['141'],
    });
  });
});
