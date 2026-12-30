import { composeBankAccountKey, listSameSwiftCodes } from './partner-bank-account.rules';

const abroad = (foreignSwiftCode: string, accountNo = 'DE89370400440532013000') => ({
  bankId: 'foreign',
  foreignSwiftCode,
  accountNo,
});

describe('partner bank account rules (QT-08)', () => {
  it.each([
    ['DEUTDEFF', ['DEUTDEFF', 'DEUTDEFFXXX']],
    ['DEUTDEFFXXX', ['DEUTDEFF', 'DEUTDEFFXXX']],
    ['DEUTDEFF500', ['DEUTDEFF500']],
    // The X's of a code of 8 are its own.
    ['ABCDEXXX', ['ABCDEXXX', 'ABCDEXXXXXX']],
  ])('writes %s as %j', (swiftCode, codes) => {
    expect(listSameSwiftCodes(swiftCode)).toEqual(codes);
  });

  it('takes an account abroad for the same by its SWIFT code and its number', () => {
    const key = composeBankAccountKey(abroad('DEUTDEFF'));

    expect(composeBankAccountKey(abroad('DEUTDEFFXXX'))).toBe(key);
    expect(composeBankAccountKey(abroad('DEUTDEFF500'))).not.toBe(key);
    expect(composeBankAccountKey(abroad('COBADEFF'))).not.toBe(key);
    expect(composeBankAccountKey(abroad('DEUTDEFF', 'DE1'))).not.toBe(key);
  });

  it('takes an account of the catalogue for the same by its bank and its number', () => {
    const atBank = (bankId: string) => ({ bankId, foreignSwiftCode: null, accountNo: '001' });

    expect(composeBankAccountKey(atBank('vcb'))).toBe(composeBankAccountKey(atBank('vcb')));
    expect(composeBankAccountKey(atBank('vcb'))).not.toBe(composeBankAccountKey(atBank('tcb')));
  });
});
