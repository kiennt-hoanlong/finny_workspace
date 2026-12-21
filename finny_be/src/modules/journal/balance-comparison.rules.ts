import { ACCOUNTING_CURRENCY, EDiscrepancyField } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { EMPLOYEE_KEY_PREFIX, PARTNER_KEY_PREFIX } from './ledger-balance.rules';

/** `partyKey` of the balance of an account itself; a party has `P:` or `E:` and its id. */
export const ACCOUNT_ROW_KEY = '-';

/** The balance a row is about, in every period. */
export interface IBalanceSubject {
  accountId: string;
  partyKey: string;
}

/**
 * The turnover of one period in one currency bucket: what is kept in `account_balances` and
 * `account_party_balances`, next to what the lines of the ledger add up to. A side with no row is 0.
 */
export interface IBalanceTurnover extends IBalanceSubject {
  periodId: string;
  currencyCode: string;
  storedDebit: Prisma.Decimal;
  recomputedDebit: Prisma.Decimal;
  storedCredit: Prisma.Decimal;
  recomputedCredit: Prisma.Decimal;
  storedForeignDebit: Prisma.Decimal;
  recomputedForeignDebit: Prisma.Decimal;
  storedForeignCredit: Prisma.Decimal;
  recomputedForeignCredit: Prisma.Decimal;
}

/** A figure as it is kept and as the ledger gives it. */
export interface IComparedAmount {
  stored: Prisma.Decimal;
  recomputed: Prisma.Decimal;
}

/** The three pairs QT-56 a compares. The closing balance is signed: positive on the debit side. */
export interface IComparedBalance {
  debit: IComparedAmount;
  credit: IComparedAmount;
  closing: IComparedAmount;
}

/** The amounts of one currency that differ, kept with the line (`foreignDetail`). */
export interface IForeignComparison {
  currencyCode: string;
  /** In dong. */
  dong: IComparedBalance;
  foreign: IComparedBalance;
}

/** One balance the ledger does not confirm, in one period: a line of a run. */
export interface IBalanceMismatch extends IBalanceSubject, IComparedBalance {
  periodId: string;
  partnerId: string | null;
  employeeId: string | null;
  mismatchedFields: EDiscrepancyField[];
  foreignDetail: IForeignComparison[];
}

const NOTHING: IComparedAmount = {
  stored: new Prisma.Decimal(0),
  recomputed: new Prisma.Decimal(0),
};

const plus = (left: IComparedAmount, right: IComparedAmount): IComparedAmount => ({
  stored: left.stored.plus(right.stored),
  recomputed: left.recomputed.plus(right.recomputed),
});

const minus = (left: IComparedAmount, right: IComparedAmount): IComparedAmount => ({
  stored: left.stored.minus(right.stored),
  recomputed: left.recomputed.minus(right.recomputed),
});

const differs = ({ stored, recomputed }: IComparedAmount): boolean => !stored.equals(recomputed);

const anyDiffers = ({ debit, credit, closing }: IComparedBalance): boolean =>
  [debit, credit, closing].some(differs);

/** The turnover of a period on top of the closing balance of the period before. */
const carry = (
  opening: IComparedAmount,
  debit: IComparedAmount,
  credit: IComparedAmount,
): IComparedBalance => ({ debit, credit, closing: plus(opening, minus(debit, credit)) });

const addUp = (balances: readonly IComparedBalance[]): IComparedBalance => ({
  debit: balances.reduce((sum, { debit }) => plus(sum, debit), NOTHING),
  credit: balances.reduce((sum, { credit }) => plus(sum, credit), NOTHING),
  closing: balances.reduce((sum, { closing }) => plus(sum, closing), NOTHING),
});

const idAfter = (partyKey: string, prefix: string): string | null =>
  partyKey.startsWith(prefix) ? partyKey.slice(prefix.length) : null;

/** Which period and balance a line is about: at most one line of a run, and one open group. */
export const composeDiscrepancyKey = ({
  periodId,
  accountId,
  partyKey,
}: IBalanceSubject & { periodId: string }): string => `${periodId}|${accountId}|${partyKey}`;

export interface IComparedPeriod {
  id: string;
  startDate: string;
}

/**
 * The periods a run compares one balance in, of `periods` in order: from the first one to the one
 * `day` falls in, or to the last one with a figure of that balance when it is later. Closing
 * balances run on, so without an end one difference of January would give a line in every period
 * FIN-02 opened ahead.
 */
export const pickComparedPeriodIds = (
  periods: readonly IComparedPeriod[],
  day: string,
  turnover: readonly { periodId: string }[],
): string[] => {
  const used = new Set(turnover.map(({ periodId }) => periodId));
  const last = periods.findLastIndex(({ id, startDate }) => startDate <= day || used.has(id));
  return periods.slice(0, last + 1).map(({ id }) => id);
};

/** One balance of one account or party, period after period. */
const compareSubject = (
  subject: IBalanceSubject,
  turnover: readonly IBalanceTurnover[],
  periodIds: readonly string[],
): IBalanceMismatch[] => {
  const currencies = [...new Set(turnover.map(({ currencyCode }) => currencyCode))].sort();
  const rows = new Map(turnover.map((row) => [`${row.periodId}|${row.currencyCode}`, row]));
  const closings = new Map(currencies.map((code) => [code, { dong: NOTHING, foreign: NOTHING }]));
  return periodIds.flatMap((periodId) => {
    const byCurrency = currencies.map((currencyCode): IForeignComparison => {
      const row = rows.get(`${periodId}|${currencyCode}`);
      const opening = closings.get(currencyCode) ?? { dong: NOTHING, foreign: NOTHING };
      const pair = (
        stored: Prisma.Decimal | undefined,
        recomputed: Prisma.Decimal | undefined,
      ): IComparedAmount =>
        stored === undefined || recomputed === undefined ? NOTHING : { stored, recomputed };
      const dong = carry(
        opening.dong,
        pair(row?.storedDebit, row?.recomputedDebit),
        pair(row?.storedCredit, row?.recomputedCredit),
      );
      const foreign = carry(
        opening.foreign,
        pair(row?.storedForeignDebit, row?.recomputedForeignDebit),
        pair(row?.storedForeignCredit, row?.recomputedForeignCredit),
      );
      closings.set(currencyCode, { dong: dong.closing, foreign: foreign.closing });
      return { currencyCode, dong, foreign };
    });
    const total = addUp(byCurrency.map(({ dong }) => dong));
    // Dong kept under the wrong currency adds up right: only the currencies tell.
    const foreignDetail = byCurrency.filter(
      ({ currencyCode, dong, foreign }) =>
        anyDiffers(foreign) ||
        (!anyDiffers(total) && currencyCode !== ACCOUNTING_CURRENCY && anyDiffers(dong)),
    );
    const mismatchedFields = [
      ...(differs(total.debit) ? [EDiscrepancyField.Debit] : []),
      ...(differs(total.credit) ? [EDiscrepancyField.Credit] : []),
      ...(differs(total.closing) ? [EDiscrepancyField.Closing] : []),
      ...(foreignDetail.length > 0 ? [EDiscrepancyField.Foreign] : []),
    ];
    return mismatchedFields.length === 0
      ? []
      : [
          {
            ...subject,
            ...total,
            periodId,
            partnerId: idAfter(subject.partyKey, PARTNER_KEY_PREFIX),
            employeeId: idAfter(subject.partyKey, EMPLOYEE_KEY_PREFIX),
            mismatchedFields,
            foreignDetail,
          },
        ];
  });
};

/**
 * QT-55, QT-56: the lines of a run, out of the whole turnover of every balance with something that
 * differs, for a run of `day`. A period with no row of its own still gives a line while its closing balance is off
 * (data-design 5.9 step 2).
 */
export const composeMismatches = (
  turnover: readonly IBalanceTurnover[],
  periods: readonly IComparedPeriod[],
  day: string,
): IBalanceMismatch[] => {
  const subjects = new Map<string, { subject: IBalanceSubject; rows: IBalanceTurnover[] }>();
  turnover.forEach((row) => {
    const { accountId, partyKey } = row;
    const key = `${accountId}|${partyKey}`;
    const found = subjects.get(key) ?? { subject: { accountId, partyKey }, rows: [] };
    found.rows.push(row);
    subjects.set(key, found);
  });
  return [...subjects.values()].flatMap(({ subject, rows }) =>
    compareSubject(subject, rows, pickComparedPeriodIds(periods, day, rows)),
  );
};
