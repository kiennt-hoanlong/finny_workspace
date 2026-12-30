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
  /** That of the line, read once: every row is held against the rates of all the lines. */
  rate: number | null;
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
/** What interest comes beside as a rule: costs, revenue, their VAT, what is accrued or deferred. */
const BESIDE_INTEREST = ['5', '6', '7', '8', '133', '3331', '335', '3387'];
/** Taxes on income, 33382 for that of a foreign lender: held back from what is paid. */
const HELD_BACK_ACCOUNTS = ['3334', '3335', '3338'];
/** How far apart the rates of an entry are as a rule. */
const RATE_SPREAD = 0.05;
/** The same for a debt of some years ago, or a currency less steady than the dollar. */
const WIDE_RATE_SPREAD = 0.25;
/** More lines of 515 and 635 than this are taken together: there are too many choices to weigh. */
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
  rate: line.lineExchangeRate?.toNumber() ?? null,
});

const toUnits = ({ cents }: IAmounts): Prisma.Decimal =>
  new Prisma.Decimal(cents).dividedBy(CENTS_PER_UNIT);

const isDebit = ({ line }: ILeg): boolean => line.debit > 0;
const isCredit = (leg: ILeg): boolean => !isDebit(leg);
const hasDollars = ({ cents }: IAmounts): boolean => cents > 0;
const isInDong = ({ line }: ILeg): boolean => line.foreignAmount === null;
const isOn = ({ line }: ILeg, accounts: readonly string[]): boolean =>
  accounts.some((code) => line.accountCode.startsWith(code));
/** An exchange difference, or interest. */
const isExchange = (leg: ILeg): boolean => isInDong(leg) && isOn(leg, EXCHANGE_ACCOUNTS);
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

/** Every choice of the lines, that of none of them first. */
const listChoices = (legs: readonly ILeg[]): ILeg[][] =>
  legs.reduce<ILeg[][]>(
    (choices, leg) => [...choices, ...choices.map((choice) => [...choice, leg])],
    [[]],
  );

/** A line and those of the other side that add up to it: a fund, and a fee with its VAT. */
const matchSums = (own: readonly ILeg[], others: readonly ILeg[]): IRow[] =>
  others.flatMap((other) => {
    const open = own.filter(({ left }) => left > 0 && left <= other.left);
    const choices = open.length > MAX_WEIGHED_LINES ? open.map((leg) => [leg]) : listChoices(open);
    const equal = choices.find((choice) => totalOf(choice, 'left') === other.left);
    return equal ? takeDong([...equal, other], leftOf) : [];
  });

/** Lines with the same left answer each other, as the two sides of the VAT on an import do. */
const matchEquals = (own: readonly ILeg[], others: readonly ILeg[]): IRow[] => [
  ...matchSums(own, others),
  ...matchSums(others, own),
];

/** Rows in dong alone between lines of the two sides, as far as both have dong left. */
const crossDong = (own: readonly ILeg[], others: readonly ILeg[]): IRow[] => {
  const equals = matchEquals(own, others);
  const both = Math.min(totalOf(own, 'left'), totalOf(others, 'left'));
  const parts = new Map([own, others].flatMap((legs) => shareOut(both, legs, 'left')));
  return [...equals, ...takeDong([...own, ...others], (leg) => parts.get(leg) ?? 0)];
};

/**
 * The lines of 515 and 635 that are interest, and so dollars, on the side that has too few. The
 * others are exchange differences, no dollars at all.
 *
 * None is interest while the other lines in dong are worth the missing dollars. Else it is the
 * fewest that bring them near to that, not the nearest: when the other side has one rate, all the
 * lines together, the differences too, are always worth just what is missing. When no choice comes
 * near, the rate has moved a lot, or a line has both interest and a difference in it: it is the
 * nearest within the wide spread, else the smallest that is enough.
 */
const findInterest = (
  plain: readonly ILeg[],
  exchange: readonly ILeg[],
  worth: number,
  spareOf: (interest: readonly ILeg[]) => number,
): readonly ILeg[] => {
  // Beside a fund, a debt, goods or a salary it is an exchange difference, even a large one.
  const spread = plain.every((leg) => isOn(leg, BESIDE_INTEREST)) ? RATE_SPREAD : WIDE_RATE_SPREAD;
  if (spareOf([]) >= worth * (1 - spread)) {
    return [];
  }
  if (exchange.length > MAX_WEIGHED_LINES) {
    return exchange;
  }

  const choices = listChoices(exchange);
  const errorOf = (choice: readonly ILeg[]): number => Math.abs(spareOf(choice) - worth);
  const within = (share: number): ILeg[][] =>
    choices
      .filter((choice) => errorOf(choice) <= worth * share)
      .sort((a, b) => errorOf(a) - errorOf(b));
  const enough = choices
    .filter((choice) => spareOf(choice) >= worth)
    .sort((a, b) => errorOf(a) - errorOf(b));
  const [interest = exchange] = [
    ...within(RATE_SPREAD).sort((a, b) => a.length - b.length),
    ...within(WIDE_RATE_SPREAD),
    ...enough,
  ];
  return interest;
};

/**
 * What the side with more dollars has in dong, against the lines that stand for dollars on the
 * other: equal ones first, then a tax held back against the interest, the rest against the plain
 * lines. What a fund in dong still pays of the interest follows with the exchange differences.
 */
const payInDong = (
  plain: readonly ILeg[],
  interest: readonly ILeg[],
  inDong: readonly ILeg[],
): IRow[] => {
  const heldBack = inDong.filter((leg) => isOn(leg, HELD_BACK_ACCOUNTS));
  return [
    ...matchEquals([...plain, ...interest], inDong),
    ...crossDong(interest, heldBack),
    ...crossDong(plain, inDong),
  ];
};

/** The missing cents over the lines that stand for them, with `dong` of what these have left. */
const giveCents = (
  missing: number,
  plain: readonly ILeg[],
  interest: readonly ILeg[],
  dong: number,
): void => {
  const ofPlain = Math.min(totalOf(plain, 'left'), dong);
  const ofInterest = Math.min(totalOf(interest, 'left'), dong - ofPlain);
  [...shareOut(ofPlain, plain, 'left'), ...shareOut(ofInterest, interest, 'left')].forEach(
    ([leg, share]) => {
      leg.dong = share;
    },
  );
  shareOut(missing, [...plain, ...interest], 'dong').forEach(([leg, share]) => {
    leg.cents = share;
  });
};

/**
 * Gives the lines in dong the dollars they stand for, so that both sides have as many: the fee of
 * the bank, the revenue and the tax of an invoice, interest. A line in dong has no rate of its own,
 * so what the dollars are worth is counted at the average rate of the side that has more. What that
 * side has in dong is paid before, on the rows returned.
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
  const [inDollars, typed] = [more.filter(hasDollars), fewer.filter(hasDollars)];
  const average = { dong: totalOf(inDollars, 'dong'), cents: totalOf(inDollars, 'cents') };
  // At least a dong: a cent of a currency like the won is less.
  const worth = Math.max(1, dongOf(missing, average));
  const spareOf = (interest: readonly ILeg[]): number =>
    totalOf([...plain, ...interest], 'dong') - totalOf(inDong, 'dong');
  const exchange = fewer.filter(isExchange);
  const interest = findInterest(plain, exchange, worth, spareOf);
  if (plain.length + interest.length === 0) {
    // No line stands for them: the rows show the dollars of the side that has more.
    shareOut(missing, typed, 'dong').forEach(([leg, share]) => {
      leg.cents += share;
    });
    return [];
  }

  const spare = spareOf(interest);
  const rows = spare > 0 ? payInDong(plain, interest, inDong) : [];
  // The exchange difference on the dollars typed here is in these lines when no other is left for it.
  const difference =
    interest.length === exchange.length
      ? dongOf(totalOf(typed, 'cents'), average) - totalOf(typed, 'dong')
      : 0;
  const isNear = Math.abs(spare - worth) <= worth * RATE_SPREAD;
  giveCents(missing, plain, interest, isNear ? spare - difference : worth);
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
 * worked out like the rate of any line. The odd dong beside a debt typed with too few dollars is
 * too little to work one out: the row keeps the rate of the line its dollars are typed on.
 */
const findRate = (row: IRow, legs: readonly ILeg[]): Prisma.Decimal | null => {
  const { debit, credit } = row;
  const rounding = roundingOf(row, legs);
  const errorOf = ({ rate }: ILeg): number =>
    rate === null ? Infinity : Math.abs((rate * row.cents) / CENTS_PER_UNIT - row.dong);
  const findNearest = (candidates: readonly ILeg[]): ILeg | undefined =>
    candidates.filter((leg) => errorOf(leg) <= rounding).sort((a, b) => errorOf(a) - errorOf(b))[0];
  const nearest = findNearest([debit, credit]) ?? findNearest(legs);
  if (nearest) {
    return nearest.line.lineExchangeRate;
  }
  const workedOut = computeLineRate(toUnits(row).toFixed(), row.dong);
  return workedOut !== null && Number(workedOut) > 0
    ? new Prisma.Decimal(workedOut)
    : (debit.line.lineExchangeRate ?? credit.line.lineExchangeRate);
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
  const rows = legs.some(hasDollars) ? splitDollars(legs) : [];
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
 * With dollars, what the two sides have in dong is matched first, then their dollars. What is left
 * are the exchange differences, on rows in dong alone. So a debt of 1.000 USD, paid at a higher rate
 * than it was booked at, is a row of 1.000 USD at the rate of the debt and one of 635 in dong.
 *
 * The rows of a line add up to its dong and to the dollars typed on it. They only come to more
 * dollars when the side that has fewer has no line in dong to stand for the rest.
 */
export const splitIntoMisaPairs = (lines: readonly IMisaPairableLine[]): IMisaPair[] => {
  // A pair typed as "Cặp Nợ Có" stands by itself; lines typed one by one have no number.
  const pairNos = new Set(lines.map(({ pairNo }) => pairNo));
  return [...pairNos].flatMap((pairNo) =>
    splitGroup(lines.filter((line) => line.pairNo === pairNo)),
  );
};
