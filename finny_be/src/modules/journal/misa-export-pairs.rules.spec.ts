import { Prisma } from '@prisma/client';
import { splitIntoPairs } from './journal-pairs.rules';
import { IMisaPairableLine, splitIntoMisaPairs } from './misa-export-pairs.rules';

type TLine = Omit<IMisaPairableLine, 'lineNo'>;

/** An amount in dollars and its rate. */
type TDollars = [amount: string, rate: string | null];

const lineOf = (accountCode: string, dollars: TDollars | null, over: Partial<TLine>): TLine => ({
  accountCode,
  pairNo: null,
  debit: 0,
  credit: 0,
  foreignAmount: dollars && new Prisma.Decimal(dollars[0]),
  lineExchangeRate: dollars?.[1] ? new Prisma.Decimal(dollars[1]) : null,
  ...over,
});
const debit = (accountCode: string, amount: number, dollars: TDollars | null = null) =>
  lineOf(accountCode, dollars, { debit: amount });
const credit = (accountCode: string, amount: number, dollars: TDollars | null = null) =>
  lineOf(accountCode, dollars, { credit: amount });
const typedAs = (pairNo: number, ...lines: TLine[]): TLine[] =>
  lines.map((line) => ({ ...line, pairNo }));

const numbered = (lines: readonly TLine[]): IMisaPairableLine[] =>
  lines.map((line, index) => ({ ...line, lineNo: index + 1 }));

const reverse = (lines: readonly TLine[]): TLine[] =>
  lines.map((line) => ({ ...line, debit: line.credit, credit: line.debit }));

/** A row as MISA reads it: the two accounts, the dong, then the dollars and their rate if any. */
type TRow = [debitCode: string, creditCode: string, dong: number, dollars?: number, rate?: number];

const splitOf = (lines: readonly TLine[]): TRow[] => {
  const codeOf = (lineNo: number): string => lines[lineNo - 1]?.accountCode ?? '';
  return splitIntoMisaPairs(numbered(lines)).map(
    ({ debitLineNo, creditLineNo, amount, foreign }): TRow => [
      codeOf(debitLineNo),
      codeOf(creditLineNo),
      amount,
      ...(foreign
        ? ([foreign.amount.toNumber(), foreign.exchangeRate?.toNumber()] as const)
        : ([] as const)),
    ],
  );
};

/** What the rows of each line add up to. */
const totalsOf = (lines: readonly TLine[]): { dong: number; dollars: number }[] => {
  const pairs = splitIntoMisaPairs(numbered(lines));
  return numbered(lines).map(({ lineNo }) => {
    const own = pairs.filter(
      ({ debitLineNo, creditLineNo }) => debitLineNo === lineNo || creditLineNo === lineNo,
    );
    const zero = new Prisma.Decimal(0);
    return {
      dong: own.reduce((total, { amount }) => total + amount, 0),
      dollars: own
        .reduce((total, { foreign }) => total.plus(foreign?.amount ?? zero), zero)
        .toNumber(),
    };
  });
};

const ENTRIES: [name: string, lines: TLine[], rows: TRow[]][] = [
  [
    'a deposit in dollars',
    [debit('1122', 25_480_000, ['1000', '25480']), credit('4111', 25_480_000)],
    [['1122', '4111', 25_480_000, 1000, 25_480]],
  ],
  [
    'an invoice with tax',
    [
      debit('6427', 10_000_000),
      debit('1331', 1_000_000),
      credit('331', 11_000_000, ['440', '25000']),
    ],
    [
      ['6427', '331', 10_000_000, 400, 25_000],
      ['1331', '331', 1_000_000, 40, 25_000],
    ],
  ],
  [
    'revenue, part of it paid in advance at another rate',
    [
      debit('131', 7_350_000, ['300', '24500']),
      debit('131', 17_836_000, ['700', '25480']),
      credit('5111', 25_186_000),
    ],
    [
      ['131', '5111', 7_350_000, 300, 24_500],
      ['131', '5111', 17_836_000, 700, 25_480],
    ],
  ],
  [
    'goods and their tax, paid from two funds at two rates',
    [
      debit('156', 25_200_000),
      debit('1331', 2_520_000),
      credit('1122', 15_180_000, ['600', '25300']),
      credit('1112', 12_540_000, ['500', '25080']),
    ],
    [
      ['156', '1122', 13_799_886, 545.45, 25_300],
      ['156', '1112', 11_400_114, 454.55, 25_080],
      ['1331', '1122', 1_380_114, 54.55, 25_300],
      ['1331', '1112', 1_139_886, 45.45, 25_080],
    ],
  ],
  [
    'costs of invoices at three rates, where rounding takes more than a cent',
    [
      debit('6421', 44_464_000),
      debit('6422', 39_430_857),
      credit('3311', 704_508, ['27.99', '25169.989282']),
      credit('3312', 83_068_120, ['3236', '25670']),
      credit('3313', 122_229, ['5.03', '24300']),
    ],
    [
      ['6421', '3311', 373_271, 14.83, 25_169.989282],
      ['6421', '3312', 44_025_605, 1715.05, 25_670],
      ['6421', '3313', 65_124, 2.68, 24_300],
      ['6422', '3311', 331_237, 13.16, 25_169.989282],
      ['6422', '3312', 39_042_515, 1520.95, 25_670],
      ['6422', '3313', 57_105, 2.35, 24_300],
    ],
  ],
  [
    'costs of two invoices, an amount so small that the rate of the other one is nearer',
    [
      debit('6421', 177_506_000),
      debit('6422', 24_205_617),
      credit('3311', 540_767, ['21.77', '24840.009187']),
      credit('3312', 201_170_850, ['8115', '24790']),
    ],
    [
      ['6421', '3311', 475_817, 19.15, 24_840.009187],
      ['6421', '3312', 177_030_183, 7141.19, 24_790],
      ['6422', '3311', 64_950, 2.62, 24_840.009187],
      ['6422', '3312', 24_140_667, 973.81, 24_790],
    ],
  ],
  [
    'a debt paid at a higher rate than it was booked at',
    [
      debit('331', 25_000_000, ['1000', '25000']),
      debit('635', 480_000),
      credit('1122', 25_480_000, ['1000', '25480']),
    ],
    [
      ['331', '1122', 25_000_000, 1000, 25_000],
      ['635', '1122', 480_000],
    ],
  ],
  [
    'a debt paid at a lower rate',
    [
      debit('331', 25_480_000, ['1000', '25480']),
      credit('1122', 25_000_000, ['1000', '25000']),
      credit('515', 480_000),
    ],
    [
      ['331', '1122', 25_000_000, 1000, 25_000],
      ['331', '515', 480_000],
    ],
  ],
  [
    'two debts paid at a gain on each',
    [
      debit('3311', 25_200_000, ['1000', '25200']),
      debit('3312', 12_700_000, ['500', '25400']),
      credit('1122', 37_500_000, ['1500', '25000']),
      credit('515', 400_000),
    ],
    [
      ['3311', '1122', 25_000_000, 1000, 25_000],
      ['3311', '515', 200_000],
      ['3312', '1122', 12_500_000, 500, 25_000],
      ['3312', '515', 200_000],
    ],
  ],
  [
    'two debts collected at a loss on each',
    [
      debit('1122', 37_500_000, ['1500', '25000']),
      debit('635', 400_000),
      credit('1311', 25_200_000, ['1000', '25200']),
      credit('1312', 12_700_000, ['500', '25400']),
    ],
    [
      ['1122', '1311', 25_000_000, 1000, 25_000],
      ['1122', '1312', 12_500_000, 500, 25_000],
      ['635', '1311', 200_000],
      ['635', '1312', 200_000],
    ],
  ],
  [
    'two debts paid at a gain on one and a loss on the other',
    [
      debit('3311', 26_000_000, ['1000', '26000']),
      debit('3312', 12_500_000, ['500', '25000']),
      credit('1122', 38_250_000, ['1500', '25500']),
      credit('515', 250_000),
    ],
    [
      ['3311', '1122', 25_500_000, 1000, 25_500],
      ['3311', '1122', 250_000],
      ['3311', '515', 250_000],
      ['3312', '1122', 12_500_000, 500, 25_000],
    ],
  ],
  [
    'two debts collected, the loss on one covered by the gain on the other',
    [
      debit('1122', 25_000_000, ['1000', '25000']),
      credit('1311', 12_000_000, ['500', '24000']),
      credit('1312', 12_800_000, ['500', '25600']),
      credit('515', 200_000),
    ],
    [
      ['1122', '1311', 12_000_000, 500, 24_000],
      ['1122', '1312', 12_800_000, 500, 25_600],
      ['1122', '515', 200_000],
    ],
  ],
  [
    'two debts paid from two accounts',
    [
      debit('3311', 25_000_000, ['1000', '25000']),
      debit('3312', 12_500_000, ['500', '25000']),
      debit('635', 720_000),
      credit('1122', 25_480_000, ['1000', '25480']),
      credit('1112', 12_740_000, ['500', '25480']),
    ],
    [
      ['3311', '1122', 16_666_500, 666.66, 25_000],
      ['3311', '1112', 8_333_500, 333.34, 25_000],
      ['3312', '1122', 8_333_500, 333.34, 25_000],
      ['3312', '1112', 4_166_500, 166.66, 25_000],
      ['635', '1122', 480_000],
      ['635', '1112', 240_000],
    ],
  ],
  [
    'a debt paid at a loss, the fee of the bank after an account of 635',
    [
      debit('331', 25_000_000, ['1000', '25000']),
      debit('6351', 480_000),
      debit('6427', 50_960),
      credit('1122', 25_530_960, ['1002', '25480']),
    ],
    [
      ['331', '1122', 25_000_000, 1000, 25_000],
      ['6351', '1122', 480_000],
      ['6427', '1122', 50_960, 2, 25_480],
    ],
  ],
  [
    'a fee booked at a rate of its own',
    [
      debit('331', 25_300_000, ['1000', '25300']),
      debit('635', 180_960),
      debit('6427', 50_000),
      credit('1122', 25_530_960, ['1002', '25480']),
    ],
    [
      ['331', '1122', 25_300_000, 1000, 25_300],
      ['635', '1122', 180_960],
      ['6427', '1122', 50_000, 2, 25_000],
    ],
  ],
  [
    'a fee and a gain at a rate that is no whole number',
    [
      debit('331', 25_600_000, ['1000', '25600']),
      debit('6427', 50_975),
      credit('515', 112_630),
      credit('1122', 25_538_345, ['1002', '25487.370259']),
    ],
    [
      ['331', '515', 112_630],
      ['331', '1122', 25_487_370, 1000, 25_487.370259],
      ['6427', '1122', 50_975, 2, 25_487.370259],
    ],
  ],
  [
    'a debt kept in dong, collected in dollars',
    [
      debit('1122', 25_480_000, ['1000', '25480']),
      credit('131', 25_000_000),
      credit('515', 480_000),
    ],
    [
      ['1122', '131', 25_000_000, 1000, 25_000],
      ['1122', '515', 480_000],
    ],
  ],
  [
    'a debt collected at a gain, less a fee and its tax',
    [
      debit('1122', 25_339_860, ['994.5', '25480']),
      debit('6427', 127_400),
      debit('1331', 12_740),
      credit('131', 25_000_000, ['1000', '25000']),
      credit('515', 480_000),
    ],
    [
      ['1122', '131', 24_862_500, 994.5, 25_000],
      ['1122', '515', 477_360],
      ['6427', '131', 125_000, 5, 25_000],
      ['6427', '515', 2_400],
      ['1331', '131', 12_500, 0.5, 25_000],
      ['1331', '515', 240],
    ],
  ],
  [
    'a debt collected at a loss, less a fee a few dong off the rate',
    [
      debit('1122', 25_392_390, ['995.78', '25500']),
      debit('635', 500_010),
      debit('6427', 107_600),
      credit('131', 26_000_000, ['1000', '26000']),
    ],
    [
      ['1122', '131', 25_392_390, 995.78, 25_500],
      ['635', '131', 500_010],
      ['6427', '131', 107_600, 4.22, 25_500],
    ],
  ],
  [
    'a few cents collected, so few that the rate of either line would do',
    [
      debit('1122', 2_548, ['0.10', '25480']),
      credit('131', 2_500, ['0.10', '25000']),
      credit('515', 48),
    ],
    [
      ['1122', '131', 2_500, 0.1, 25_000],
      ['1122', '515', 48],
    ],
  ],
  [
    'a debt in dollars collected in dong',
    [
      debit('1121', 25_480_000),
      credit('131', 25_000_000, ['1000', '25000']),
      credit('515', 480_000),
    ],
    [
      ['1121', '131', 25_000_000, 1000, 25_000],
      ['1121', '515', 480_000],
    ],
  ],
  [
    'a loan paid back with its interest, the exchange difference and a fee',
    [
      debit('3411', 25_000_000, ['1000', '25000']),
      debit('635', 480_000),
      debit('635', 1_274_000),
      debit('6427', 50_960),
      credit('1122', 26_804_960, ['1052', '25480']),
    ],
    [
      ['3411', '1122', 25_000_000, 1000, 25_000],
      ['635', '1122', 480_000],
      ['635', '1122', 1_274_000, 50, 25_480],
      ['6427', '1122', 50_960, 2, 25_480],
    ],
  ],
  [
    'a loan paid back at a gain, with its interest and a fee',
    [
      debit('3411', 25_600_000, ['1000', '25600']),
      debit('635', 1_274_000),
      debit('6427', 50_960),
      credit('1122', 26_804_960, ['1052', '25480']),
      credit('515', 120_000),
    ],
    [
      ['3411', '1122', 25_480_000, 1000, 25_480],
      ['3411', '515', 120_000],
      ['635', '1122', 1_274_000, 50, 25_480],
      ['6427', '1122', 50_960, 2, 25_480],
    ],
  ],
  [
    'the interest of two loans',
    [debit('635', 1_250_000), debit('635', 750_000), credit('1122', 2_000_000, ['80', '25000'])],
    [
      ['635', '1122', 1_250_000, 50, 25_000],
      ['635', '1122', 750_000, 30, 25_000],
    ],
  ],
  [
    'two loans paid back, each with its exchange difference and its interest',
    [
      debit('3411', 25_000_000, ['1000', '25000']),
      debit('635', 480_000),
      debit('635', 1_274_000),
      debit('3411', 50_400_000, ['2000', '25200']),
      debit('635', 560_000),
      debit('635', 764_400),
      credit('1122', 78_478_400, ['3080', '25480']),
    ],
    [
      ['3411', '1122', 25_000_000, 1000, 25_000],
      ['635', '1122', 480_000],
      ['635', '1122', 1_274_000, 50, 25_480],
      ['3411', '1122', 50_400_000, 2000, 25_200],
      ['635', '1122', 560_000],
      ['635', '1122', 764_400, 30, 25_480],
    ],
  ],
  [
    'interest and the exchange difference in one line',
    [
      debit('3411', 25_000_000, ['1000', '25000']),
      debit('635', 1_754_000),
      credit('1122', 26_754_000, ['1050', '25480']),
    ],
    [
      ['3411', '1122', 25_000_000, 1000, 25_000],
      ['635', '1122', 1_274_000, 50, 25_480],
      ['635', '1122', 480_000],
    ],
  ],
  [
    'an invoice of three equal parts, cut to the cent',
    [
      debit('6421', 1_000_000),
      debit('6422', 1_000_000),
      debit('6427', 1_000_000),
      credit('331', 3_000_000, ['117.65', '25499.362516']),
    ],
    [
      ['6421', '331', 1_000_000, 39.21, 25_499.362516],
      ['6422', '331', 1_000_000, 39.22, 25_499.362516],
      ['6427', '331', 1_000_000, 39.22, 25_499.362516],
    ],
  ],
  [
    'the same in a currency where a cent is worth less than a dong',
    [
      debit('6421', 1_000),
      debit('6422', 1_000),
      debit('6427', 1_000),
      credit('331', 3_000, ['100', '30']),
    ],
    [
      ['6421', '331', 1_000, 33.33, 30],
      ['6422', '331', 1_000, 33.33, 30],
      ['6427', '331', 1_000, 33.34, 30],
    ],
  ],
  [
    'a revaluation, in dong alone',
    [debit('1122', 480_000, ['0', null]), credit('515', 480_000)],
    [['1122', '515', 480_000]],
  ],
  [
    'pairs typed one by one',
    [
      ...typedAs(
        1,
        debit('331', 25_000_000, ['1000', '25000']),
        credit('1122', 25_000_000, ['1000', '25000']),
      ),
      ...typedAs(2, debit('6427', 50_000), credit('1122', 50_000, ['2', '25000'])),
      ...typedAs(3, debit('642', 480_000), credit('1121', 480_000)),
    ],
    [
      ['331', '1122', 25_000_000, 1000, 25_000],
      ['6427', '1122', 50_000, 2, 25_000],
      ['642', '1121', 480_000],
    ],
  ],
];

describe('the rows of an entry in the file for MISA (FIN-02 QT-89 c)', () => {
  it('are the pairs the rest of the books read, for an entry in dong', () => {
    const lines = numbered([
      debit('6427', 30_000_001),
      debit('1331', 3_000_000),
      credit('331', 20_000_000),
      credit('1121', 13_000_001),
    ]);
    expect(splitIntoMisaPairs(lines)).toEqual(
      splitIntoPairs(lines).map((pair) => ({ ...pair, foreign: null })),
    );
  });

  it.each(ENTRIES)('tell %s', (_name, lines, rows) => {
    expect(splitOf(lines)).toEqual(rows);
  });

  it.each(ENTRIES)(
    'add up to the lines of %s, and a reversal takes it all back',
    (_name, lines) => {
      const totals = totalsOf(lines);
      expect(totals).toEqual(
        lines.map((line) => ({
          dong: line.debit + line.credit,
          dollars: line.foreignAmount?.toNumber() ?? (expect.any(Number) as number),
        })),
      );
      expect(totalsOf(reverse(lines))).toEqual(totals);
    },
  );

  it('take every line of 515 or 635 for interest when there are too many to choose from', () => {
    const interest = Array.from({ length: 30 }, () => debit('635', 250_000));
    const rows = splitOf([
      debit('3411', 25_000_000, ['1000', '25000']),
      ...interest,
      credit('1122', 32_500_000, ['1300', '25000']),
    ]);
    expect(rows).toEqual([
      ['3411', '1122', 25_000_000, 1000, 25_000],
      ...interest.map(() => ['635', '1122', 250_000, 10, 25_000]),
    ]);
  });

  it('have the dollars of the side with more when no line is left to answer for them', () => {
    const lines = [
      debit('331', 25_000_000, ['1000', '25000']),
      credit('1122', 25_000_000, ['980.39', '25500.05']),
    ];
    expect(splitOf(lines)).toEqual([['331', '1122', 25_000_000, 1000, 25_000]]);
    expect(splitOf(reverse(lines))).toEqual([['1122', '331', 25_000_000, 1000, 25_000]]);
  });
});
