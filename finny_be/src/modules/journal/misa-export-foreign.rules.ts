import { FOREIGN_AMOUNT_DECIMALS } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IJournalPair, IPairableLine } from './journal-pairs.rules';

/** A line as far as its amount in the currency of the entry is concerned. */
export interface IForeignLine extends IPairableLine {
  /** `null` on a line in dong; 0, without a rate, on one of a revaluation. */
  foreignAmount: Prisma.Decimal | null;
  lineExchangeRate: Prisma.Decimal | null;
}

/** What a pair has in the currency of the entry, at the rate of the line it comes from. */
export interface IForeignShare {
  amount: Prisma.Decimal;
  exchangeRate: Prisma.Decimal | null;
}

interface IForeignSource {
  foreignAmount: Prisma.Decimal;
  exchangeRate: Prisma.Decimal | null;
  isDebit: boolean;
  /** Of the line, in dong. */
  dong: number;
  /** The pairs the line is in. */
  pairs: IJournalPair[];
}

const toSources = (
  { lineNo, debit, credit, foreignAmount, lineExchangeRate }: IForeignLine,
  pairs: readonly IJournalPair[],
): IForeignSource[] =>
  foreignAmount?.greaterThan(0)
    ? [
        {
          foreignAmount,
          exchangeRate: lineExchangeRate,
          isDebit: debit > 0,
          dong: debit + credit,
          pairs: pairs.filter(
            (pair) => pair.debitLineNo === lineNo || pair.creditLineNo === lineNo,
          ),
        },
      ]
    : [];

/** The lines that are a pair of their own come first, and a debit before a credit. */
const byClaim = (a: IForeignSource, b: IForeignSource): number =>
  Number(a.pairs.length > 1) - Number(b.pairs.length > 1) || Number(b.isDebit) - Number(a.isDebit);

/**
 * "Số tiền nguyên tệ" and "Tỷ giá" of the pairs of an entry (FIN-02 QT-89 c): MISA takes one amount
 * for a debit against a credit, and either line may have dollars.
 *
 * A line that is one pair gives it all its dollars. A line of several pairs gives what is left to
 * those that have none yet, by their dong and the rest to the last: the rows of a line never tell
 * of more than the line. So a debt of 1.000 USD, paid at a rate other than the one it was booked
 * at, is a row of 1.000 USD and a row of none, the exchange difference.
 */
export const shareForeignAmounts = (
  pairs: readonly IJournalPair[],
  lines: readonly IForeignLine[],
): Map<IJournalPair, IForeignShare> => {
  const shares = new Map<IJournalPair, IForeignShare>();
  const sources = lines.flatMap((line) => toSources(line, pairs)).sort(byClaim);
  sources.forEach(({ foreignAmount, exchangeRate, dong, pairs: ofLine }) => {
    let left = ofLine.reduce(
      (rest, pair) => rest.minus(shares.get(pair)?.amount ?? 0),
      foreignAmount,
    );
    const open = ofLine.filter((pair) => !shares.has(pair));
    open.forEach((pair, index) => {
      const part = foreignAmount
        .times(pair.amount)
        .dividedBy(dong)
        .toDecimalPlaces(FOREIGN_AMOUNT_DECIMALS);
      const amount = index === open.length - 1 ? left : Prisma.Decimal.min(left, part);
      if (amount.greaterThan(0)) {
        shares.set(pair, { amount, exchangeRate });
        left = left.minus(amount);
      }
    });
  });
  return shares;
};
