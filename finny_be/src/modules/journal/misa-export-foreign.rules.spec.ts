import { Prisma } from '@prisma/client';
import { splitIntoPairs } from './journal-pairs.rules';
import { IForeignLine, shareForeignAmounts } from './misa-export-foreign.rules';

type TAmounts = Omit<IForeignLine, 'lineNo'>;

/** An amount in dollars and its rate. */
type TDollars = [amount: string, rate: string | null];

const lineOf = (
  side: Pick<TAmounts, 'debit'> | Pick<TAmounts, 'credit'>,
  dollars: TDollars | null,
  pairNo: number | null,
): TAmounts => ({
  debit: 0,
  credit: 0,
  ...side,
  pairNo,
  foreignAmount: dollars && new Prisma.Decimal(dollars[0]),
  lineExchangeRate: dollars?.[1] ? new Prisma.Decimal(dollars[1]) : null,
});
const debitOf = (debit: number, dollars: TDollars | null = null, pairNo: number | null = null) =>
  lineOf({ debit }, dollars, pairNo);
const creditOf = (credit: number, dollars: TDollars | null = null, pairNo: number | null = null) =>
  lineOf({ credit }, dollars, pairNo);

/** Of each pair, in order: its dollars and their rate, or `null`. */
const shareOut = (...amounts: TAmounts[]): ([number, number | null] | null)[] => {
  const lines = amounts.map((line, index) => ({ ...line, lineNo: index + 1 }));
  const pairs = splitIntoPairs(lines);
  const shares = shareForeignAmounts(pairs, lines);
  return pairs.map((pair) => {
    const share = shares.get(pair);
    return share ? [share.amount.toNumber(), share.exchangeRate?.toNumber() ?? null] : null;
  });
};

describe('the dollars of each row of the file for MISA (FIN-02 QT-89 c)', () => {
  it('are none for an entry in dong', () => {
    expect(shareOut(debitOf(30), debitOf(3), creditOf(33))).toEqual([null, null]);
  });

  it('are those of the line that has some, when a pair is one line each', () => {
    expect(shareOut(debitOf(25_480_000, ['1000', '25480']), creditOf(25_480_000))).toEqual([
      [1000, 25480],
    ]);
    expect(shareOut(debitOf(7_644_100), creditOf(7_644_100, ['300', '25480.333333']))).toEqual([
      [300, 25480.333333],
    ]);
  });

  it('are those of the debit when both lines have some', () => {
    expect(
      shareOut(debitOf(25_000_000, ['1000', '25000']), creditOf(25_000_000, ['980.39', '25500'])),
    ).toEqual([[1000, 25000]]);
  });

  it('are shared by dong among the rows of an invoice with tax', () => {
    expect(
      shareOut(debitOf(10_000_000), debitOf(1_000_000), creditOf(11_000_000, ['440', '25000'])),
    ).toEqual([
      [400, 25000],
      [40, 25000],
    ]);
  });

  it.each([
    [
      'a debt paid at a higher rate',
      [
        debitOf(25_000_000, ['1000', '25000']),
        debitOf(480_000),
        creditOf(25_480_000, ['1000', '25480']),
      ],
    ],
    [
      'a debt collected at a higher rate',
      [
        debitOf(25_480_000, ['1000', '25480']),
        creditOf(25_000_000, ['1000', '25000']),
        creditOf(480_000),
      ],
    ],
  ])('leave the exchange difference without any: %s', (_case, lines) => {
    expect(shareOut(...lines)).toEqual([[1000, 25000], null]);
  });

  it('give what the others left to a line in dong, and none to the one after it', () => {
    expect(
      shareOut(
        debitOf(15_000_000, ['600', '25000']),
        debitOf(7_500_000, ['300', '25000']),
        // The fee of the bank, 100 USD, then the exchange difference.
        debitOf(2_548_000),
        debitOf(432_000),
        creditOf(25_480_000, ['1000', '25480']),
      ),
    ).toEqual([[600, 25000], [300, 25000], [100, 25480], null]);
  });

  it('give a line in dong no more than the others left', () => {
    expect(
      shareOut(
        debitOf(24_750_000, ['990', '25000']),
        debitOf(700_000),
        debitOf(30_000),
        creditOf(25_480_000, ['1000', '25480']),
      ),
    ).toEqual([[990, 25000], [10, 25480], null]);
  });

  it('add up to the line, the odd cent on its last row', () => {
    expect(
      shareOut(debitOf(1_000), debitOf(1_000), debitOf(1_000), creditOf(3_000, ['100', '30'])),
    ).toEqual([
      [33.33, 30],
      [33.33, 30],
      [33.34, 30],
    ]);
  });

  it('are never below 0 when the other side has more', () => {
    expect(
      shareOut(
        debitOf(25_000_000, ['1100', '22727.272727']),
        debitOf(480_000),
        creditOf(25_480_000, ['1000', '25480']),
      ),
    ).toEqual([[1100, 22727.272727], null]);
  });

  it('go by the debits when both sides have several lines', () => {
    const rate = '25000';
    expect(
      shareOut(
        debitOf(15_000_000, ['600', rate]),
        debitOf(10_000_000),
        creditOf(12_500_000, ['500', rate]),
        creditOf(12_500_000, ['500', rate]),
      ),
    ).toEqual([
      [300, 25000],
      [300, 25000],
      [200, 25000],
      [200, 25000],
    ]);
  });

  it('are none on a line that only changes the dong', () => {
    expect(shareOut(debitOf(480_000, ['0', null]), creditOf(480_000))).toEqual([null]);
  });

  it('stay with the pair they were typed in', () => {
    expect(
      shareOut(
        debitOf(25_000_000, ['1000', '25000'], 1),
        creditOf(25_000_000, ['1000', '25000'], 1),
        debitOf(480_000, null, 2),
        creditOf(480_000, null, 2),
      ),
    ).toEqual([[1000, 25000], null]);
  });
});
