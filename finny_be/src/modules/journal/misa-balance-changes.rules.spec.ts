import { Prisma } from '@prisma/client';
import { IBalanceAccount } from './ledger-balance.rules';
import { composeBalanceChanges, IMisaBalanceChange } from './misa-balance-changes.rules';

const dong = (amount: number) => new Prisma.Decimal(amount);

const accountOf = (over: Partial<IBalanceAccount>): IBalanceAccount => ({
  id: 'a-6427',
  tracksForeignCurrency: false,
  tracksPartner: false,
  requiresEmployee: false,
  ...over,
});

const changeOf = (over: Partial<IMisaBalanceChange>): IMisaBalanceChange => ({
  accountId: 'a-6427',
  currencyCode: 'VND',
  partnerId: null,
  employeeId: null,
  debit: dong(0),
  credit: dong(0),
  foreignDebit: dong(0),
  foreignCredit: dong(0),
  ...over,
});

describe('composeBalanceChanges', () => {
  const payable = accountOf({ id: 'a-331', tracksPartner: true });
  const advance = accountOf({ id: 'a-141', requiresEmployee: true });
  const bank = accountOf({ id: 'a-1122', tracksForeignCurrency: true });

  it('keeps the currency of the entry only on an account that follows one (QT-34 a)', () => {
    const inDollars = { currencyCode: 'USD', debit: dong(25_480), foreignDebit: dong(1) };

    const { accounts } = composeBalanceChanges(
      [changeOf({ ...inDollars, accountId: bank.id }), changeOf(inDollars)],
      [bank, accountOf({})],
    );

    expect(accounts).toEqual([
      expect.objectContaining({ currencyCode: 'USD', debit: dong(25_480), foreignDebit: dong(1) }),
      expect.objectContaining({ currencyCode: 'VND', debit: dong(25_480), foreignDebit: dong(0) }),
    ]);
  });

  it.each<[name: string, account: IBalanceAccount, party: object | null]>([
    ['by partner where the account tracks them', payable, { partnerId: 'p', employeeId: null }],
    ['by employee where it asks for one', advance, { partnerId: null, employeeId: 'e' }],
    ['by nobody elsewhere', accountOf({}), null],
  ])('keeps a change %s (QT-35)', (_, account, party) => {
    const change = changeOf({
      accountId: account.id,
      partnerId: 'p',
      employeeId: 'e',
      credit: dong(7),
    });

    const { accounts, parties } = composeBalanceChanges([change], [account]);

    expect(accounts).toEqual([expect.objectContaining({ accountId: account.id, credit: dong(7) })]);
    expect(parties).toEqual(
      party === null ? [] : [expect.objectContaining({ ...party, credit: dong(7) })],
    );
  });

  it('counts the employee of a line without a partner, and leaves out a line that names nobody', () => {
    const { parties } = composeBalanceChanges(
      [
        changeOf({ accountId: payable.id, employeeId: 'e', debit: dong(3) }),
        changeOf({ accountId: payable.id, debit: dong(4) }),
      ],
      [payable],
    );

    expect(parties).toEqual([expect.objectContaining({ partnerId: null, employeeId: 'e' })]);
  });

  it('takes the amounts of the originals off: what is left may be less than nothing', () => {
    const { accounts } = composeBalanceChanges([changeOf({ debit: dong(-5) })], [accountOf({})]);

    expect(accounts).toEqual([expect.objectContaining({ debit: dong(-5) })]);
  });
});
