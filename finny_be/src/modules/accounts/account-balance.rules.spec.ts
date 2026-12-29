import { EAccountBalanceLeft } from '@finny/shared';
import { IAccountRemainder } from '../journal/catalogue-usage.service';
import { findAccountLeft } from './account-balance.rules';

const { Total, Party, Currency, OtherCompany, HiddenCompany } = EAccountBalanceLeft;

const row = (over: Partial<IAccountRemainder>): IAccountRemainder => ({
  companyId: 'hl',
  currencyCode: 'VND',
  partnerId: null,
  employeeId: null,
  balance: 0,
  foreignBalance: 0,
  ...over,
});
const find = (rows: IAccountRemainder[], seen = ['hl', 'md'], working = 'hl') =>
  findAccountLeft(rows, working, ['hl', 'md', 'mk'], new Set(seen));

describe('findAccountLeft (UC 4.2 nhánh 1a, QT-10)', () => {
  it('lets a settled account go', () => {
    expect(find([])).toBeNull();
  });

  it('H10 the whole, over every party and currency', () => {
    const rows = [
      row({ partnerId: 'an-phat', balance: 5_000_000 }),
      row({ partnerId: 'sao-mai', currencyCode: 'USD', balance: 7_500_000, foreignBalance: 300 }),
    ];

    expect(find(rows)).toMatchObject({ code: Total, companyId: 'hl', amount: 12_500_000 });
  });

  it('E19 one party while the whole is nothing: the debit of the two', () => {
    const rows = [
      row({ partnerId: 'khac', balance: -5_000_000 }),
      row({ partnerId: 'an-phat', balance: 5_000_000 }),
    ];

    expect(find(rows)).toMatchObject({ code: Party, partnerId: 'an-phat', amount: 5_000_000 });
  });

  it('an employee is a party too; what no party explains is named by the party', () => {
    const rows = [row({ balance: -2_000 }), row({ employeeId: 'nv-1', balance: 2_000 })];

    expect(find(rows)).toMatchObject({ code: Party, employeeId: 'nv-1', amount: 2_000 });
  });

  it('H09, E23 a currency while nothing is left in dong: the first by its code', () => {
    const rows = [
      row({ currencyCode: 'USD', foreignBalance: 1_000 }),
      row({ currencyCode: 'EUR', foreignBalance: -20.5 }),
    ];

    expect(find(rows)).toMatchObject({ code: Currency, currencyCode: 'EUR', amount: -20.5 });
  });

  it('a currency two parties owe one another is still left', () => {
    const rows = [
      row({ currencyCode: 'USD', partnerId: 'a', foreignBalance: -10 }),
      row({ currencyCode: 'USD', partnerId: 'b', foreignBalance: 10 }),
    ];

    expect(find(rows)).toMatchObject({ code: Currency, currencyCode: 'USD', amount: 10 });
  });

  it('E102 adds cents exactly: 0,10 and 0,20 against 0,30 leave nothing in all', () => {
    const cents = (partnerId: string, foreignBalance: number) =>
      row({ currencyCode: 'USD', partnerId, foreignBalance });

    // Each party still has its own: the largest is told, not what a sum of floats leaves over.
    expect(find([cents('a', 0.1), cents('b', 0.2), cents('c', -0.3)])).toMatchObject({
      code: Currency,
      amount: -0.3,
    });
    expect(find([cents('a', 0.1), cents('b', 0.2)])).toMatchObject({ amount: 0.3 });
  });

  it('adds 15 digits exactly: nothing is left of an account settled in parts (BA-Q-090)', () => {
    const parts = [999_999_999_999_998, -500_000_000_000_000, -499_999_999_999_998];

    expect(find(parts.map((balance) => row({ balance })))).toBeNull();
    expect(find([row({ balance: 999_999_999_999_998 })])).toMatchObject({
      amount: 999_999_999_999_998,
    });
  });

  it('dong moved between two currencies is settled', () => {
    const rows = [row({ balance: 5_000 }), row({ currencyCode: 'USD', balance: -5_000 })];

    expect(find(rows)).toBeNull();
  });

  it('E20, E21 names the working company first, then one the user views, then none', () => {
    const [here, there, far] = [
      row({ balance: 1 }),
      row({ companyId: 'md', balance: 2 }),
      row({ companyId: 'mk', balance: 3 }),
    ];

    expect(find([far, there, here])).toMatchObject({ code: Total, companyId: 'hl' });
    expect(find([far, there, here], ['hl', 'md'], 'md')).toMatchObject({ companyId: 'md' });
    expect(find([far, there])).toMatchObject({ code: OtherCompany, companyId: 'md' });
    expect(find([far])).toMatchObject({ code: HiddenCompany });
  });
});
