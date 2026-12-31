import { ELedgerPartyKind } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IPartyLine } from './ledger-balance.rules';

const ZERO = new Prisma.Decimal(0);

/** The balances kept for an account in one currency, added up over some periods. */
export interface IBalanceSum {
  accountId: string;
  currencyCode: string;
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  foreignDebit: Prisma.Decimal;
  foreignCredit: Prisma.Decimal;
}

export interface IPartyBalanceSum extends IBalanceSum, IPartyLine {}

/** The balances of the account and those by party, over the same periods. */
export interface IBalanceSums {
  accounts: readonly IBalanceSum[];
  parties: readonly IPartyBalanceSum[];
}

interface IMovement {
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
}

/** Before the periods of the table, and in them. */
export interface IMovements {
  opening: IMovement;
  period: IMovement;
}

/** Who a unit is of, by id. */
export interface IPartyKey {
  kind: ELedgerPartyKind;
  id: string;
}

/**
 * The smallest thing that stands on one side: a party of an account, or what the account holds
 * without a party. Whether the units of an account are set off against each other is for its
 * nature to say (QT-73).
 */
export interface IBalanceUnit {
  accountId: string;
  party: IPartyKey | null;
  dong: IMovements;
  foreign: IMovements;
}

export interface IUnitOptions {
  /** The foreign currency of the figures `foreign`; `null`: they stay at 0. */
  currencyCode: string | null;
  /** The partner whose row the postings of a partner stand in (QT-37). */
  countedPartnerOf: (partnerId: string) => string;
}

const noMovements = (): IMovements => ({
  opening: { debit: ZERO, credit: ZERO },
  period: { debit: ZERO, credit: ZERO },
});

const plus = (a: IMovement, debit: Prisma.Decimal, credit: Prisma.Decimal): IMovement => ({
  debit: a.debit.plus(debit),
  credit: a.credit.plus(credit),
});

const partyOf = (
  { partnerId, employeeId }: IPartyLine,
  countedPartnerOf: IUnitOptions['countedPartnerOf'],
): IPartyKey | null => {
  if (employeeId !== null) {
    return { kind: ELedgerPartyKind.Employee, id: employeeId };
  }
  return partnerId === null
    ? null
    : { kind: ELedgerPartyKind.Partner, id: countedPartnerOf(partnerId) };
};

/**
 * The units of a table. What an account holds without a party is what is left of its balance once
 * its parties are taken away, so the units of an account always add up to its balance.
 */
export const composeBalanceUnits = (
  sums: { opening: IBalanceSums; period: IBalanceSums },
  { currencyCode, countedPartnerOf }: IUnitOptions,
): IBalanceUnit[] => {
  const units = new Map<string, IBalanceUnit>();
  const add = (
    when: keyof IMovements,
    sum: IBalanceSum,
    party: IPartyKey | null,
    sign: 1 | -1,
  ): void => {
    const key = `${sum.accountId}|${party === null ? '' : `${party.kind}:${party.id}`}`;
    const unit = units.get(key) ?? {
      accountId: sum.accountId,
      party,
      dong: noMovements(),
      foreign: noMovements(),
    };
    unit.dong[when] = plus(unit.dong[when], sum.debit.times(sign), sum.credit.times(sign));
    if (sum.currencyCode === currencyCode) {
      unit.foreign[when] = plus(
        unit.foreign[when],
        sum.foreignDebit.times(sign),
        sum.foreignCredit.times(sign),
      );
    }
    units.set(key, unit);
  };
  (['opening', 'period'] as const).forEach((when) => {
    sums[when].accounts.forEach((sum) => add(when, sum, null, 1));
    sums[when].parties.forEach((sum) => {
      const party = partyOf(sum, countedPartnerOf);
      if (party !== null) {
        add(when, sum, party, 1);
        add(when, sum, null, -1);
      }
    });
  });
  return [...units.values()];
};
