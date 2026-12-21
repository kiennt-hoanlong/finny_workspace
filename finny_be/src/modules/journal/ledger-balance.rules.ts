import { ACCOUNTING_CURRENCY } from '@finny/shared';

/** What the balances need to know of the account of a line. `IPostingAccount` carries it. */
export interface IBalanceAccount {
  id: string;
  /** The account follows a foreign currency, such as 1122 (QT-15 b). */
  tracksForeignCurrency: boolean;
  /** Its lines name a partner or an employee, such as 131 and 1388 (QT-12 a). */
  tracksPartner: boolean;
  /** Its lines name an employee, such as 141 and 334 (QT-12). */
  requiresEmployee: boolean;
}

/**
 * The currency bucket a line goes to (data-design 3.9, QT-34 a): an account that follows a foreign
 * currency keeps the currency of the entry, a revaluation line with a foreign amount of 0 included;
 * every other account keeps everything under VND, so that the 6427 line of a USD entry does not
 * split the balance of 6427 in two. Posting, recalculating and reconciling bucket by this one rule.
 */
export const balanceBucket = (
  entryCurrency: string,
  account: Pick<IBalanceAccount, 'tracksForeignCurrency'>,
): string => (account.tracksForeignCurrency ? entryCurrency : ACCOUNTING_CURRENCY);

/** Only a bucket of a foreign currency counts foreign amounts: under VND they are 0. */
export const keepsForeignAmounts = (bucket: string): boolean => bucket !== ACCOUNTING_CURRENCY;

/** Who a line of an account is kept for in `account_party_balances`. */
export type TPartyDimension = 'PARTNER' | 'EMPLOYEE';

/**
 * Data-design 3.10, QT-35: an account that asks for the employee (141, 334) keeps its lines by
 * employee; one that tracks partners (131, 1388) by partner, and by employee where a line names no
 * partner (QT-12 a). An account asking for both is kept by employee: the advance or the pay is owed
 * to the person, whatever partner the line also names.
 * Any other account, 642 with an employee on its line included, has no party balance.
 */
export const partyDimensionOf = (
  account: Pick<IBalanceAccount, 'tracksPartner' | 'requiresEmployee'>,
): TPartyDimension | null => {
  if (account.requiresEmployee) {
    return 'EMPLOYEE';
  }
  return account.tracksPartner ? 'PARTNER' : null;
};

/** `partyKey` repeats the party without a NULL, so that the unique index and ON CONFLICT work. */
export const PARTNER_KEY_PREFIX = 'P:';
export const EMPLOYEE_KEY_PREFIX = 'E:';

export interface IPartyLine {
  partnerId: string | null;
  employeeId: string | null;
}

/**
 * The `partyKey` of a line under the dimension of its account, as the CHECK of the table spells it;
 * `null` when the line names nobody it could be kept for: such a line stays out of the party
 * balances.
 */
export const composePartyKey = (dimension: TPartyDimension, line: IPartyLine): string | null => {
  if (dimension === 'PARTNER' && line.partnerId !== null) {
    return `${PARTNER_KEY_PREFIX}${line.partnerId}`;
  }
  return line.employeeId === null ? null : `${EMPLOYEE_KEY_PREFIX}${line.employeeId}`;
};

/**
 * The accounts sorted by the rules above, as the set-based statements take them: those whose lines
 * keep the currency of the entry (`balanceBucket`), and those kept by partner or by employee.
 */
export interface IBalanceAccountSets {
  foreignCurrencyIds: string[];
  partnerIds: string[];
  employeeIds: string[];
}

export const composeBalanceAccountSets = (
  accounts: Iterable<IBalanceAccount>,
): IBalanceAccountSets => {
  const sets: IBalanceAccountSets = { foreignCurrencyIds: [], partnerIds: [], employeeIds: [] };
  for (const account of accounts) {
    if (account.tracksForeignCurrency) {
      sets.foreignCurrencyIds.push(account.id);
    }
    const dimension = partyDimensionOf(account);
    if (dimension === 'PARTNER') {
      sets.partnerIds.push(account.id);
    }
    if (dimension === 'EMPLOYEE') {
      sets.employeeIds.push(account.id);
    }
  }
  return sets;
};
