import { Prisma } from '@prisma/client';
import { IBalanceSums } from './ledger-balance-units.rules';
import {
  balanceBucket,
  composePartyKey,
  IBalanceAccount,
  IPartyLine,
  keepsForeignAmounts,
  PARTNER_KEY_PREFIX,
  partyDimensionOf,
} from './ledger-balance.rules';

const ZERO = new Prisma.Decimal(0);

/**
 * What the entries edited in the MISA version change in the balances of one account, by currency
 * of the entry, partner and employee: the sums of their lines there, less those of the originals.
 */
export interface IMisaBalanceChange extends IPartyLine {
  accountId: string;
  currencyCode: string;
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  /** The foreign amounts of the lines on each side. */
  foreignDebit: Prisma.Decimal;
  foreignCredit: Prisma.Decimal;
}

/** The party of a line as `account_party_balances` keeps it: one of the two, or no row. */
const keptPartyOf = (account: IBalanceAccount, line: IPartyLine): IPartyLine | null => {
  const dimension = partyDimensionOf(account);
  const key = dimension && composePartyKey(dimension, line);
  if (key === null) {
    return null;
  }
  return key.startsWith(PARTNER_KEY_PREFIX)
    ? { partnerId: line.partnerId, employeeId: null }
    : { partnerId: null, employeeId: line.employeeId };
};

/**
 * The changes as the balances kept for each period hold their figures (`account_balances`,
 * `account_party_balances`): added to those of the original books, they give the MISA version's.
 */
export const composeBalanceChanges = (
  changes: readonly IMisaBalanceChange[],
  accounts: readonly IBalanceAccount[],
): IBalanceSums => {
  const accountOf = new Map(accounts.map((account) => [account.id, account]));
  const kept = changes.flatMap(({ partnerId, employeeId, ...change }) => {
    const account = accountOf.get(change.accountId);
    if (account === undefined) {
      return [];
    }
    const currencyCode = balanceBucket(change.currencyCode, account);
    const isForeign = keepsForeignAmounts(currencyCode);
    return [
      {
        party: keptPartyOf(account, { partnerId, employeeId }),
        sum: {
          ...change,
          currencyCode,
          foreignDebit: isForeign ? change.foreignDebit : ZERO,
          foreignCredit: isForeign ? change.foreignCredit : ZERO,
        },
      },
    ];
  });
  return {
    accounts: kept.map(({ sum }) => sum),
    parties: kept.flatMap(({ sum, party }) => (party === null ? [] : [{ ...sum, ...party }])),
  };
};
