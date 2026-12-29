import { computeLineRate, FOREIGN_AMOUNT_DECIMALS, sumDong } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IJournalPair, IPairableLine, shareOf, splitIntoPairs } from './journal-pairs.rules';

/** A line as far as the rows of the file are concerned. */
export interface IMisaPairableLine extends IPairableLine {
  accountCode: string;
  /** `null` on a line in dong; 0, without a rate, on one of a revaluation. */
  foreignAmount: Prisma.Decimal | null;
  lineExchangeRate: Prisma.Decimal | null;
}

/** What a row has in the currency of the entry. */
export interface IForeignShare {
  amount: Prisma.Decimal;
  exchangeRate: Prisma.Decimal | null;
}

/** One debit against one credit: a row of the file. */
export interface IMisaPair extends IJournalPair {
  /** `null` on a row in dong alone. */
  foreign: IForeignShare | null;
}

/** Whole numbers both: the dollars are counted in cents. */
interface IAmounts {
  dong: number;
  cents: number;
}

/** A line with the dollars typed on it, or those it stands for, and the dong that go with them. */
interface ILeg extends IAmounts {
  line: IMisaPairableLine;
  /** Of all its dong, what no row has yet. */
  left: number;
}

interface IRow extends IAmounts {
  debit: ILeg;
  credit: ILeg;
}

interface IDollarRow extends IRow {
  /** The dong of its dollars at the higher rate of its two lines. */
  worth: number;
}

const CENTS_PER_UNIT = 10 ** FOREIGN_AMOUNT_DECIMALS;
/** An exchange difference is booked there, and so is the interest of a loan or a deposit. */
const EXCHANGE_ACCOUNTS = ['515', '635'];
/** How far apart the rates of one entry can be. The dollars of a line in dong are known no better. */
const RATE_SPREAD = 0.05;
/** Of more lines of 515 and 635 than this it is all or none: there are too many choices to weigh. */
const MAX_WEIGHED_LINES = 10;
/**
 * How far the dollars of a line in dong can be from its dong: a cent, and up to half of one more
 * when they fall on lines of several rates.
 */
const CENTS_OFF = 1.5;

const toLeg = (line: IMisaPairableLine): ILeg => ({
  line,
  dong: line.debit + line.credit,
  cents: line.foreignAmount?.times(CENTS_PER_UNIT).toNumber() ?? 0,
  left: line.debit + line.credit,
});

const toUnits = ({ cents }: IAmounts): Prisma.Decimal =>
  new Prisma.Decimal(cents).dividedBy(CENTS_PER_UNIT);

const isDebit = ({ line }: ILeg): boolean => line.debit > 0;
const isCredit = (leg: ILeg): boolean => !isDebit(leg);
const isInDong = ({ line }: ILeg): boolean => line.foreignAmount === null;
/** An exchange difference, or interest. */
const isExchange = (leg: ILeg): boolean =>
  isInDong(leg) && EXCHANGE_ACCOUNTS.some((code) => leg.line.accountCode.startsWith(code));
/** Any other line in dong: a cost, revenue, a tax, a fund in dong. */
const isPlain = (leg: ILeg): boolean => isInDong(leg) && !isExchange(leg);

const totalOf = (legs: readonly ILeg[], key: 'dong' | 'cents' | 'left'): number =>
  Number(sumDong(legs.map((leg) => leg[key])));

/** `cents` in dong, at the rate of `total`. */
const dongOf = (cents: number, total: IAmounts): number =>
  shareOf(total.dong, cents, BigInt(total.cents));

/** `amount` over the lines by their `key`. Cut at the running totals, the parts add up to it. */
const shareOut = (
  amount: number,
  legs: readonly ILeg[],
  key: 'dong' | 'left',
): [ILeg, number][] => {
  const whole = BigInt(totalOf(legs, key));
  let [part, given] = [0, 0];
  return legs.map((leg) => {
    part += leg[key];
    const share = (whole > 0n ? shareOf(amount, part, whole) : amount) - given;
    given += share;
    return [leg, share];
  });
};

/** The split of the books, over the part of each line that `amountOf` reads. */
const matchLegs = (
  legs: readonly ILeg[],
  amountOf: (leg: ILeg) => number,
): { debit: ILeg; credit: ILeg; amount: number }[] => {
  const byLineNo = new Map(legs.map((leg) => [leg.line.lineNo, leg]));
  const parts = legs.map((leg): IPairableLine => ({
    lineNo: leg.line.lineNo,
    pairNo: null,
    debit: isDebit(leg) ? amountOf(leg) : 0,
    credit: isDebit(leg) ? 0 : amountOf(leg),
  }));
  return splitIntoPairs(parts).flatMap(({ debitLineNo, creditLineNo, amount }) => {
    const debit = byLineNo.get(debitLineNo);
    const credit = byLineNo.get(creditLineNo);
    return debit && credit ? [{ debit, credit, amount }] : [];
  });
};

const addDong = (row: IRow, dong: number): void => {
  row.dong += dong;
  row.debit.left -= dong;
  row.credit.left -= dong;
};

/** Rows in dong alone, split like the books do. */
const takeDong = (legs: readonly ILeg[], amountOf: (leg: ILeg) => number): IRow[] =>
  matchLegs(legs, amountOf).map(({ debit, credit, amount }) => {
    const row: IRow = { debit, credit, dong: 0, cents: 0 };
    addDong(row, amount);
    return row;
  });

const leftOf = ({ left }: ILeg): number => left;

/**
 * Rows in dong alone between lines of the two sides, as far as both have dong left. Two lines with
 * the same left answer each other, as the two sides of the VAT on an import do.
 */
const crossDong = (own: readonly ILeg[], others: readonly ILeg[]): IRow[] => {
  const equals = own.flatMap((leg) => {
    const other = others.find(({ left }) => left > 0 && left === leg.left);
    return other ? takeDong([leg, other], leftOf) : [];
  });
  const both = Math.min(totalOf(own, 'left'), totalOf(others, 'left'));
  const parts = new Map([own, others].flatMap((legs) => shareOut(both, legs, 'left')));
  return [...equals, ...takeDong([...own, ...others], (leg) => parts.get(leg) ?? 0)];
};

/** Every choice of the lines, that of none of them first. */
const listChoices = (legs: readonly ILeg[]): (readonly ILeg[])[] =>
  legs.length > MAX_WEIGHED_LINES
    ? [[], legs]
    : legs.reduce<ILeg[][]>(
        (choices, leg) => [...choices, ...choices.map((choice) => [...choice, leg])],
        [[]],
      );

/**
 * The lines of 515 and 635 that are interest, and so dollars, on the side that has too few. The
 * others are exchange differences, no dollars at all. It is the fewest that bring what the lines in
 * dong are worth near to the missing dollars. The nearest choice would take the differences too:
 * when the other side has one rate, all its lines together are always worth just what is missing.
 * Interest that is less than the tolerance is not told apart from a difference.
 */
const findInterest = (
  side: readonly ILeg[],
  errorOf: (interest: readonly ILeg[]) => number,
  tolerance: number,
): readonly ILeg[] => {
  // Without another line in dong, one of 515 or 635 must stand for the dollars.
  const choices = listChoices(side.filter(isExchange)).slice(side.some(isPlain) ? 0 : 1);
  const near = choices.filter((choice) => errorOf(choice) <= tolerance);
  const [interest = []] =
    near.length > 0
      ? near.sort((a, b) => a.length - b.length || errorOf(a) - errorOf(b))
      : choices.sort((a, b) => errorOf(a) - errorOf(b));
  return interest;
};

/** The missing cents over the lines that stand for them, by the dong that go with dollars. */
const giveCents = (
  missing: number,
  plain: readonly ILeg[],
  interest: readonly ILeg[],
  dongOfInterest: number,
): void => {
  plain.forEach((leg) => {
    leg.dong = leg.left;
  });
  shareOut(dongOfInterest, interest, 'left').forEach(([leg, share]) => {
    leg.dong = share;
  });
  shareOut(missing, [...plain, ...interest], 'dong').forEach(([leg, share]) => {
    leg.cents = share;
  });
};

/**
 * Gives the lines in dong the dollars they stand for, so that both sides have as many: the fee of
 * the bank, the revenue and the tax of an invoice, interest. A line in dong has no rate of its own,
 * so what it is worth is counted at the average rate of the side with more dollars. What that side
 * has in dong comes off first, on the rows returned: a tax held back, a fee paid from 1121.
 */
const evenOutCents = (legs: readonly ILeg[]): IRow[] => {
  const [debits, credits] = [legs.filter(isDebit), legs.filter(isCredit)];
  const surplus = totalOf(debits, 'cents') - totalOf(credits, 'cents');
  const [more, fewer] = surplus > 0 ? [debits, credits] : [credits, debits];
  const [plain, inDong] = [fewer.filter(isPlain), more.filter(isPlain)];
  if (surplus === 0) {
    return crossDong(plain, inDong);
  }

  const missing = Math.abs(surplus);
  const inDollars = more.filter(({ cents }) => cents > 0);
  const average = { dong: totalOf(inDollars, 'dong'), cents: totalOf(inDollars, 'cents') };
  const dongOfOthers = totalOf(plain, 'dong') - totalOf(inDong, 'dong');
  const errorOf = (interest: readonly ILeg[]): number => {
    const dong = dongOfOthers + totalOf(interest, 'dong');
    return Math.abs(shareOf(average.cents, dong, BigInt(average.dong)) - missing);
  };
  const tolerance = missing * RATE_SPREAD;
  const interest = findInterest(fewer, errorOf, tolerance);
  const standing = [...plain, ...interest];
  if (standing.length === 0) {
    // With dollars on every line, the rows show those of the side that has more.
    shareOut(missing, fewer, 'dong').forEach(([leg, share]) => {
      leg.cents += share;
    });
    return [];
  }

  const isNear = errorOf(interest) <= tolerance;
  // What the other side has in dong pays the fees, unless it is more than they are: it is a tax
  // held back then, which is of the interest.
  const sources =
    totalOf(plain, 'left') < totalOf(inDong, 'left') ? [interest, plain] : [plain, interest];
  const rows =
    totalOf(standing, 'left') > totalOf(inDong, 'left')
      ? sources.flatMap((own) => crossDong(own, inDong))
      : [];
  // Not near, the lines of interest have an exchange difference in them, which is no dollars.
  const spare = totalOf(interest, 'left');
  const worth = Math.max(0, dongOf(missing, average) - totalOf(plain, 'left'));
  giveCents(missing, plain, interest, isNear ? spare : Math.min(spare, worth));
  return rows;
};

/** How far rounding can take the dong of a row from its dollars. Each line adds a dong to it. */
const roundingOf = ({ dong, cents }: IAmounts, legs: readonly ILeg[]): number =>
  (CENTS_OFF * dong) / cents + legs.length;

const toDollarRow = (debit: ILeg, credit: ILeg, cents: number): IDollarRow => {
  const [atDebit, atCredit] = [dongOf(cents, debit), dongOf(cents, credit)];
  const row = { debit, credit, cents, dong: 0, worth: Math.max(atDebit, atCredit) };
  addDong(row, Math.min(atDebit, atCredit));
  return row;
};

const mostLeftOf = ({ debit, credit }: IRow): number => Math.max(debit.left, credit.left);
const bothLeftOf = ({ debit, credit }: IRow): number => Math.min(debit.left, credit.left);

/** The dollars of one side against those of the other. */
const matchDollars = (legs: readonly ILeg[]): IRow[] => {
  // At the lower of the two rates first: neither line can run out of dong.
  const rows = matchLegs(legs, ({ cents }) => cents).map(({ debit, credit, amount }) =>
    toDollarRow(debit, credit, amount),
  );
  const lackOf = (row: IDollarRow): number => Math.max(0, row.worth - row.dong);
  const raise = (row: IDollarRow): void => addDong(row, Math.min(lackOf(row), bothLeftOf(row)));
  // Then at the higher one where both lines still have the dong for it.
  rows.forEach((row) => {
    if (bothLeftOf(row) >= lackOf(row) - roundingOf(row, legs)) {
      raise(row);
    }
  });
  // What rounding left goes on the rows too, first where neither line has an exchange difference.
  [...rows]
    .sort((a, b) => mostLeftOf(a) - mostLeftOf(b))
    .forEach((row) => {
      const odd = bothLeftOf(row);
      addDong(row, odd <= roundingOf(row, legs) ? odd : 0);
    });
  // A line in dong has no rate to keep: what it has left goes with its dollars, as far as it can.
  rows.filter(({ debit, credit }) => isInDong(debit) || isInDong(credit)).forEach(raise);
  return rows;
};

const compareRows = (a: IRow, b: IRow): number =>
  a.debit.line.lineNo - b.debit.line.lineNo ||
  a.credit.line.lineNo - b.credit.line.lineNo ||
  b.cents - a.cents;

/**
 * The rate that turns the dollars of the row into its dong: that of one of its two lines, else of
 * another line of the entry. When there is none, as for a fee booked at a rate of its own, it is
 * worked out like the rate of any line.
 */
const findRate = (row: IRow, legs: readonly ILeg[]): Prisma.Decimal | null => {
  const errorOf = (rate: Prisma.Decimal): number =>
    Math.abs((rate.toNumber() * row.cents) / CENTS_PER_UNIT - row.dong);
  const [rate] = [[row.debit, row.credit], legs].flatMap((candidates) =>
    candidates
      .flatMap(({ line }) => line.lineExchangeRate ?? [])
      .filter((candidate) => errorOf(candidate) <= roundingOf(row, legs))
      .sort((a, b) => errorOf(a) - errorOf(b)),
  );
  if (rate) {
    return rate;
  }
  const workedOut = computeLineRate(toUnits(row).toFixed(), row.dong);
  return workedOut === null ? null : new Prisma.Decimal(workedOut);
};

const splitDollars = (legs: readonly ILeg[]): IRow[] => {
  const inDong = evenOutCents(legs);
  const inDollars = matchDollars(legs);
  // Then the exchange differences, with what the dollars left of the other lines.
  const [exchange, others] = [legs.filter(isExchange), legs.filter((leg) => !isExchange(leg))];
  const losses = crossDong(exchange.filter(isDebit), others.filter(isCredit));
  const gains = crossDong(others.filter(isDebit), exchange.filter(isCredit));
  return [...inDong, ...inDollars, ...losses, ...gains];
};

const splitGroup = (lines: readonly IMisaPairableLine[]): IMisaPair[] => {
  const legs = lines.map(toLeg);
  const rows = legs.some(({ cents }) => cents > 0) ? splitDollars(legs) : [];
  return [...rows, ...takeDong(legs, leftOf)].sort(compareRows).map((row) => ({
    debitLineNo: row.debit.line.lineNo,
    creditLineNo: row.credit.line.lineNo,
    amount: row.dong,
    foreign: row.cents > 0 ? { amount: toUnits(row), exchangeRate: findRate(row, legs) } : null,
  }));
};

/**
 * An entry as the rows MISA takes (FIN-02 QT-89 c): one debit against one credit, with one amount
 * in the currency of the entry. An entry in dong is split like in the rest of the books.
 *
 * With dollars, the dollars of the two sides are matched first, and the exchange difference is on
 * rows in dong alone. So a debt of 1.000 USD, paid at a higher rate than it was booked at, is a row
 * of 1.000 USD at the rate of the debt and one of 635 in dong. The rows of a line add up to the
 * line, in dong as in the dollars typed on it.
 */
export const splitIntoMisaPairs = (lines: readonly IMisaPairableLine[]): IMisaPair[] => {
  // A pair typed as "Cặp Nợ Có" stands by itself; lines typed one by one have no number.
  const pairNos = new Set(lines.map(({ pairNo }) => pairNo));
  return [...pairNos].flatMap((pairNo) =>
    splitGroup(lines.filter((line) => line.pairNo === pairNo)),
  );
};
