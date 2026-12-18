import { Prisma } from '@prisma/client';
import { composeBookRate } from './journal-book-rate.rules';

const totals = (debit: string, credit: string, foreignDebit: string, foreignCredit: string) => ({
  debit: new Prisma.Decimal(debit),
  credit: new Prisma.Decimal(credit),
  foreignDebit: new Prisma.Decimal(foreignDebit),
  foreignCredit: new Prisma.Decimal(foreignCredit),
});

describe('composeBookRate (UC 4.2 step 5)', () => {
  it('divides the balance in dong by the balance in the currency', () => {
    // 3.000 USD came in at 25.300 and 25.500, 1.000 USD left at the rate of then.
    expect(composeBookRate(totals('76100000', '25366667', '3000', '1000'))).toEqual({
      rate: '25366.666500',
      foreignBalance: '2000.00',
      balance: 50_733_333,
    });
  });

  it('gives the example of the use case', () => {
    expect(composeBookRate(totals('50800000', '0', '2000', '0')).rate).toBe('25400.000000');
  });

  it('rounds the rate to six decimals, half up', () => {
    expect(composeBookRate(totals('10', '0', '3', '0')).rate).toBe('3.333333');
    expect(composeBookRate(totals('20', '0', '3', '0')).rate).toBe('6.666667');
  });

  it('has no rate once the currency is all gone, or overdrawn', () => {
    expect(composeBookRate(totals('25000000', '25000000', '1000', '1000'))).toEqual({
      rate: null,
      foreignBalance: '0.00',
      balance: 0,
    });
    expect(composeBookRate(totals('0', '0', '0', '10')).rate).toBeNull();
  });
});
