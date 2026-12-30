import { sumDong } from '@finny/shared';

/** A line as far as the split into pairs is concerned. Amounts are whole dong. */
export interface IPairableLine {
  lineNo: number;
  /** Set on both lines of a pair typed as "Cặp Nợ Có"; `null` on an entry typed line by line. */
  pairNo: number | null;
  debit: number;
  credit: number;
}

/** One debit against one credit. */
export interface IJournalPair {
  debitLineNo: number;
  creditLineNo: number;
  amount: number;
}

interface IOpenLine {
  lineNo: number;
  left: number;
}

const byLineNo = (a: { lineNo: number }, b: { lineNo: number }): number => a.lineNo - b.lineNo;

const sumLeft = (lines: readonly IOpenLine[]): bigint => sumDong(lines.map(({ left }) => left));

/** `amount * part / whole`, rounded down. Through bigint: the product leaves the safe integers. */
export const shareOf = (amount: number, part: number, whole: bigint): number =>
  Number((BigInt(amount) * BigInt(part)) / whole);

/** `amount` cut in proportion to `weights`, the odd dong on the last share. */
export const cutInProportion = (amount: number, weights: readonly number[]): number[] => {
  const whole = sumDong(weights);
  const shares = weights.map((weight) => shareOf(amount, weight, whole));
  const odd = amount - shares.reduce((total, share) => total + share, 0);
  return shares.map((share, index) => (index === shares.length - 1 ? share + odd : share));
};

interface IShare {
  credit: IOpenLine;
  amount: number;
}

/**
 * Spreads `amount` over the credits in proportion to what each has left, the odd dong on the last
 * one. A credit too small for them passes the rest on to the one before it.
 */
const spread = (amount: number, credits: readonly IOpenLine[]): IShare[] => {
  const whole = sumLeft(credits);
  const shares = credits.map((credit) => ({
    credit,
    amount: shareOf(amount, credit.left, whole),
  }));
  let odd = amount - shares.reduce((total, share) => total + share.amount, 0);
  [...shares].reverse().forEach((share) => {
    const extra = Math.min(odd, share.credit.left - share.amount);
    share.amount += extra;
    odd -= extra;
  });
  return shares;
};

const splitByProportion = (lines: readonly IPairableLine[]): IJournalPair[] => {
  const credits: IOpenLine[] = lines
    .filter(({ credit }) => credit > 0)
    .map(({ lineNo, credit }) => ({ lineNo, left: credit }));
  return lines
    .filter(({ debit }) => debit > 0)
    .flatMap(({ lineNo: debitLineNo, debit }) => {
      const open = credits.filter(({ left }) => left > 0);
      const room = sumLeft(open);
      // A draft being checked may not balance yet: what has no other side is left out.
      const shares = open.length > 0 ? spread(room < debit ? Number(room) : debit, open) : [];
      return shares.flatMap(({ credit, amount }) => {
        credit.left -= amount;
        return amount > 0 ? [{ debitLineNo, creditLineNo: credit.lineNo, amount }] : [];
      });
    });
};

const splitByPairNo = (lines: readonly IPairableLine[]): IJournalPair[] =>
  lines
    .filter(({ debit }) => debit > 0)
    .flatMap(({ lineNo, pairNo, debit }) => {
      const other = lines.find((line) => line.pairNo === pairNo && line.credit > 0);
      return other ? [{ debitLineNo: lineNo, creditLineNo: other.lineNo, amount: debit }] : [];
    });

/**
 * An entry as pairs of one debit and one credit (QT-16, QT-78 b). The contra accounts, the cash
 * lines, the statistics behind the suggestions and the MISA file all read this one split, so they
 * never tell different stories. The MISA file splits the dollars of an entry the same way before
 * its dong: `splitIntoMisaPairs`.
 *
 * Typed in pairs, each pair is one. Typed line by line with a single line on one side, each line of
 * the other side is one. With several lines on both sides the amounts are shared in proportion, in
 * the order of the lines, and the pairs of a line always add up to the line, on either side. For
 * that, the odd dong goes to the last part that still has room for it.
 *
 * An entry made from a file may have both (`withFilePairs`): the lines typed beside its rows balance
 * by themselves, and are split among themselves.
 */
export const splitIntoPairs = (lines: readonly IPairableLine[]): IJournalPair[] => {
  const ordered = [...lines].sort(byLineNo);
  return [
    ...splitByPairNo(ordered.filter(({ pairNo }) => pairNo !== null)),
    ...splitByProportion(ordered.filter(({ pairNo }) => pairNo === null)),
  ];
};

export interface IContraLine extends IPairableLine {
  accountCode: string;
}

const compareCodes = (a: string, b: string): number => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

/** Account codes as a ledger lists them: each once, in order, such as "1121, 331". */
export const joinAccountCodes = (codes: readonly string[]): string =>
  [...new Set(codes)].sort(compareCodes).join(', ');

/**
 * The contra accounts of a line, as the ledger shows them (QT-16): of a pair, the other account;
 * otherwise every account of the other side that is of no pair either. Part of the checksum: a change
 * to the result needs a new `CHECKSUM_VERSION`.
 */
export const composeContraAccountText = (
  line: IContraLine,
  lines: readonly IContraLine[],
): string => {
  const isDebit = line.debit > 0;
  const others = lines.filter(
    (other) => (isDebit ? other.credit > 0 : other.debit > 0) && other.pairNo === line.pairNo,
  );
  return joinAccountCodes(others.map(({ accountCode }) => accountCode));
};
