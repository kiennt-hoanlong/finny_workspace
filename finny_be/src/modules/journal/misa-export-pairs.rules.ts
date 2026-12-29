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

/** A line with the dollars typed on it, or those it stands for. */
interface ILeg extends IAmounts {
  line: IMisaPairableLine;
  /** Of its dong, what no row has yet. */
  left: number;
}

interface IRow extends IAmounts {
  debit: ILeg;
  credit: ILeg;
}

interface IDollarRow extends IRow {
  /** Its dollars at the higher rate of its two lines. A line in dong has none of its own. */
  worth: number;
}

const CENTS_PER_UNIT = 10 ** FOREIGN_AMOUNT_DECIMALS;
/** An exchange difference is booked there, and so is the interest of a loan or a deposit. */
const EXCHANGE_ACCOUNTS = ['515', '635'];
/**
 * A part of the missing dollars too large to come from a difference between two rates, which is a
 * few per cent. Interest that is less than this beside a larger fee is not told apart from it.
 */
const INTEREST_SHARE = 1 / 4;
/** Of more lines of 515 and 635 than this, all are taken: there are too many choices to weigh. */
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

const isExchangeAccount = ({ line }: ILeg): boolean =>
  EXCHANGE_ACCOUNTS.some((code) => line.accountCode.startsWith(code));

const totalOf = (legs: readonly ILeg[], key: keyof IAmounts): number =>
  Number(sumDong(legs.map((leg) => leg[key])));

/** `cents` over the lines by their dong. Cut at the running totals, each part is right to the cent. */
const shareCents = (cents: number, legs: readonly ILeg[]): [ILeg, number][] => {
  const whole = BigInt(totalOf(legs, 'dong'));
  let [dong, given] = [0, 0];
  return legs.map((leg) => {
    dong += leg.dong;
    const share = shareOf(cents, dong, whole) - given;
    given += share;
    return [leg, share];
  });
};

/** Every choice of one or more of the lines. */
const listChoices = (legs: readonly ILeg[]): (readonly ILeg[])[] =>
  legs.length > MAX_WEIGHED_LINES
    ? [legs]
    : legs.reduce<ILeg[][]>(
        (choices, leg) => [...choices, [leg], ...choices.map((choice) => [...choice, leg])],
        [],
      );

/**
 * What the lines in dong of `side` stand for when it has `missing` cents fewer than the other side:
 * the fee of the bank, the revenue and the tax of an invoice. An exchange difference is no dollars
 * at all, so 515 and 635 come in only when the other lines are worth far too little: the rest is
 * interest then, of those among them that together are worth the nearest to it.
 */
const findMissingCents = (
  side: readonly ILeg[],
  missing: number,
  worthOf: (dong: number) => number,
): [ILeg, number][] => {
  const inDong = side.filter(({ cents }) => cents === 0);
  const others = inDong.filter((leg) => !isExchangeAccount(leg));
  const rest = missing - worthOf(totalOf(others, 'dong'));
  const errorOf = (choice: readonly ILeg[]): number =>
    Math.abs(worthOf(totalOf(choice, 'dong')) - rest);
  const [interest] = listChoices(inDong.filter(isExchangeAccount)).sort(
    (a, b) => errorOf(a) - errorOf(b),
  );
  if (interest && rest > missing * INTEREST_SHARE) {
    return [...shareCents(missing - rest, others), ...shareCents(rest, interest)];
  }
  // With dollars on every line, the rows show those of the side that has more.
  return shareCents(missing, others.length > 0 ? others : side);
};

/**
 * The lines with as many dollars on one side as on the other. A line in dong has no rate of its
 * own, so what it stands for is counted at the average rate of the other side.
 */
const evenOutCents = (legs: readonly ILeg[]): readonly ILeg[] => {
  const [debits, credits] = [legs.filter(isDebit), legs.filter((leg) => !isDebit(leg))];
  const surplus = totalOf(debits, 'cents') - totalOf(credits, 'cents');
  if (surplus === 0) {
    return legs;
  }
  const [more, fewer] = surplus > 0 ? [debits, credits] : [credits, debits];
  const inDollars = more.filter(({ cents }) => cents > 0);
  const [cents, dong] = [totalOf(inDollars, 'cents'), BigInt(totalOf(inDollars, 'dong'))];
  const missing = new Map(
    findMissingCents(fewer, Math.abs(surplus), (worth) => shareOf(cents, worth, dong)),
  );
  return legs.map((leg) => ({ ...leg, cents: leg.cents + (missing.get(leg) ?? 0) }));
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

/** How far rounding can take the dong of a row from its dollars. Each line adds a dong to it. */
const roundingOf = ({ dong, cents }: IAmounts, legs: readonly ILeg[]): number =>
  (CENTS_OFF * dong) / cents + legs.length;

const toDollarRow = (debit: ILeg, credit: ILeg, cents: number): IDollarRow => {
  const worthOn = ({ dong, cents: whole }: ILeg): number => shareOf(dong, cents, BigInt(whole));
  const rated = [debit, credit].filter(({ line }) => line.lineExchangeRate !== null);
  const row = { debit, credit, cents, dong: 0, worth: Math.max(0, ...rated.map(worthOn)) };
  addDong(row, Math.min(worthOn(debit), worthOn(credit)));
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
  // Then at the higher one where both lines still have the dong for it: that of the line across
  // from one in dong, or of a debt with a loss that the gain on another debt covers.
  rows.forEach((row) => {
    const more = Math.max(0, row.worth - row.dong);
    if (bothLeftOf(row) >= more - roundingOf(row, legs)) {
      addDong(row, Math.min(more, bothLeftOf(row)));
    }
  });
  // What rounding left goes on the rows too, first where neither line has an exchange difference.
  [...rows]
    .sort((a, b) => mostLeftOf(a) - mostLeftOf(b))
    .forEach((row) => {
      const odd = bothLeftOf(row);
      addDong(row, odd <= roundingOf(row, legs) ? odd : 0);
    });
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

const splitGroup = (lines: readonly IMisaPairableLine[]): IMisaPair[] => {
  const legs = evenOutCents(lines.map(toLeg));
  const inDollars = matchDollars(legs);
  const inDong = matchLegs(legs, ({ left }) => left).map(
    ({ debit, credit, amount: dong }): IRow => ({ debit, credit, cents: 0, dong }),
  );
  return [...inDollars, ...inDong].sort(compareRows).map((row) => ({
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
 * With dollars, the dollars of the two sides are matched first, each row at the rate of one of its
 * two lines. What the lines then have left is the exchange difference, on rows in dong alone. So a
 * debt of 1.000 USD, paid at a higher rate than it was booked at, is a row of 1.000 USD at the rate
 * of the debt and one of 635 in dong. The rows of a line add up to the line, in dong as in dollars,
 * and the dong of a row with dollars are, to a cent, its dollars at its rate.
 */
export const splitIntoMisaPairs = (lines: readonly IMisaPairableLine[]): IMisaPair[] => {
  // A pair typed as "Cặp Nợ Có" stands by itself; lines typed one by one have no number.
  const pairNos = new Set(lines.map(({ pairNo }) => pairNo));
  return [...pairNos].flatMap((pairNo) =>
    splitGroup(lines.filter((line) => line.pairNo === pairNo)),
  );
};
