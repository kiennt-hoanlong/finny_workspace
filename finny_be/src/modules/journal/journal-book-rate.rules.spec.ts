import { EExchangeRateType, EJournalEntryKind } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  composeBookRate,
  findBookRateOverrides,
  findUntouchedLine,
  isPaidAtBookRate,
  pickBookRate,
} from './journal-book-rate.rules';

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

  it.each([
    ['0', '0'],
    ['0', '500000'],
  ])('has no rate while no dong are left with the currency (%s less %s)', (debit, credit) => {
    expect(composeBookRate(totals(debit, credit, '100', '0')).rate).toBeNull();
  });
});

const FOREIGN_CASH = { code: '1122', requiresCashSource: true, tracksForeignCurrency: true };

describe('isPaidAtBookRate (UC 4.2, field 11)', () => {
  const paid = { credit: 12_700_000, foreignAmount: '500.00', rateType: EExchangeRateType.Book };

  it('is money paid out of a foreign cash account at "Ghi sổ"', () => {
    expect(isPaidAtBookRate(paid, FOREIGN_CASH)).toBe(true);
  });

  it.each([
    ['money that comes in', { ...paid, credit: 0 }],
    ['another kind of rate', { ...paid, rateType: EExchangeRateType.Actual }],
    ['no kind of rate', { ...paid, rateType: null }],
    ['a foreign amount of 0', { ...paid, foreignAmount: '0.00' }],
    ['no foreign amount', { ...paid, foreignAmount: null }],
  ])('is not %s', (_case, line) => {
    expect(isPaidAtBookRate(line, FOREIGN_CASH)).toBe(false);
  });

  it.each([
    ['a debt in the currency', { ...FOREIGN_CASH, requiresCashSource: false }],
    ['cash in dong', { ...FOREIGN_CASH, code: '1121', tracksForeignCurrency: false }],
    ['1121 as the chart was loaded', { ...FOREIGN_CASH, code: '1121' }],
    ['an account the company does not see', undefined],
  ])('is not on %s', (_case, account) => {
    expect(isPaidAtBookRate(paid, account)).toBe(false);
  });
});

describe('pickBookRate (UC 4.2, 5e)', () => {
  const bookRate = { rate: '25400.000000', foreignBalance: '2000.00', balance: 50_800_000 };

  it('is the rate of the source while it holds what the line pays', () => {
    expect(pickBookRate({ foreignAmount: '2000.00' }, bookRate)).toBe('25400.000000');
  });

  it('is none when the source holds less, has no rate or is not read', () => {
    expect(pickBookRate({ foreignAmount: '2000.01' }, bookRate)).toBeNull();
    expect(
      pickBookRate({ foreignAmount: '1.00' }, { ...bookRate, rate: null, balance: 0 }),
    ).toBeNull();
    expect(pickBookRate({ foreignAmount: '1.00' }, undefined)).toBeNull();
  });
});

describe('findUntouchedLine (UC 4.2, field 11: filled in again once what it comes from changes)', () => {
  const line = {
    id: 'line-2',
    accountId: 'acc-1122',
    credit: 12_700_000,
    foreignAmount: '500.00',
    rateType: EExchangeRateType.Book,
    fundSourceId: 'fund-usd',
  };
  const saved = {
    postingDate: '2027-01-10',
    lines: new Map([['line-2', { ...line, suggestedBookRate: '25400.000000' }]]),
  };

  it('is the saved line while nothing its dong come from has changed', () => {
    const sentBack = { ...line, foreignAmount: '500' };

    expect(findUntouchedLine(sentBack, '2027-01-10', saved)?.suggestedBookRate).toBe(
      '25400.000000',
    );
  });

  it.each([
    ['another posting date', line, '2027-01-11'],
    ['another foreign amount', { ...line, foreignAmount: '500.01' }, '2027-01-10'],
    ['another fund source', { ...line, fundSourceId: 'fund-usd-2' }, '2027-01-10'],
    ['another kind of rate', { ...line, rateType: EExchangeRateType.Actual }, '2027-01-10'],
    ['other dong', { ...line, credit: 12_750_000 }, '2027-01-10'],
    ['another account', { ...line, accountId: 'acc-1112' }, '2027-01-10'],
    ['no id: a new line', { ...line, id: undefined }, '2027-01-10'],
    ['an id the entry does not have', { ...line, id: 'line-3' }, '2027-01-10'],
  ])('is none with %s', (_case, changed, postingDate) => {
    expect(findUntouchedLine(changed, postingDate, saved)).toBeUndefined();
  });

  it('is none for an entry never saved', () => {
    expect(findUntouchedLine(line, '2027-01-10', undefined)).toBeUndefined();
  });
});

describe('findBookRateOverrides (FIN-21, the monthly report of exceptions)', () => {
  const kind = EJournalEntryKind.Normal;
  const line = {
    lineNo: 2,
    credit: 15_240_000,
    foreignAmount: '600.00',
    suggestedBookRate: '25400.000000',
    lineExchangeRate: '25400.000000',
  };

  it('is empty while the dong are the ones filled in, or none were', () => {
    const typedAlone = { ...line, suggestedBookRate: null, credit: 15_000_000 };

    expect(findBookRateOverrides({ kind, lines: [line, typedAlone] })).toBeNull();
  });

  it('names the line with the rate and the dong of both', () => {
    const typed = { ...line, credit: 15_300_000, lineExchangeRate: '25500.000000' };

    expect(findBookRateOverrides({ kind, lines: [{ ...line, lineNo: 1 }, typed] })).toEqual([
      {
        lineNo: 2,
        suggestedBookRate: '25400.000000',
        suggestedAmount: 15_240_000,
        lineExchangeRate: '25500.000000',
        amount: 15_300_000,
      },
    ]);
  });

  it('is empty for a reversal, whose dong are on the other side of what was filled in', () => {
    const reversed = { ...line, credit: 0 };

    expect(
      findBookRateOverrides({ kind: EJournalEntryKind.Reversal, lines: [reversed] }),
    ).toBeNull();
  });
});
