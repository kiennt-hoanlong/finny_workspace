import { JOURNAL_AMOUNT_MAX } from '@finny/shared';
import {
  composeContraAccountText,
  cutInProportion,
  IContraLine,
  IJournalPair,
  splitIntoPairs,
} from './journal-pairs.rules';

const debit = (lineNo: number, amount: number, accountCode = '6427'): IContraLine => ({
  lineNo,
  pairNo: null,
  debit: amount,
  credit: 0,
  accountCode,
});

const credit = (lineNo: number, amount: number, accountCode = '1121'): IContraLine => ({
  lineNo,
  pairNo: null,
  debit: 0,
  credit: amount,
  accountCode,
});

const inPair = (line: IContraLine, pairNo: number): IContraLine => ({ ...line, pairNo });

const totalOf = (pairs: IJournalPair[], key: 'debitLineNo' | 'creditLineNo', lineNo: number) =>
  pairs.filter((pair) => pair[key] === lineNo).reduce((total, { amount }) => total + amount, 0);

describe('splitIntoPairs (QT-16, QT-78 b)', () => {
  it('gives one part per debit against a single credit (example of QT-78)', () => {
    expect(
      splitIntoPairs([debit(1, 10_000_000), debit(2, 1_000_000, '1331'), credit(3, 11_000_000)]),
    ).toEqual([
      { debitLineNo: 1, creditLineNo: 3, amount: 10_000_000 },
      { debitLineNo: 2, creditLineNo: 3, amount: 1_000_000 },
    ]);
  });

  it('gives one part per credit against a single debit', () => {
    expect(splitIntoPairs([debit(1, 33), credit(2, 30), credit(3, 3)])).toEqual([
      { debitLineNo: 1, creditLineNo: 2, amount: 30 },
      { debitLineNo: 1, creditLineNo: 3, amount: 3 },
    ]);
  });

  it('follows the pairs of an entry typed in pairs, whatever the amounts', () => {
    expect(
      splitIntoPairs([
        inPair(debit(1, 70), 1),
        inPair(credit(2, 70), 1),
        inPair(debit(3, 30), 2),
        inPair(credit(4, 30), 2),
      ]),
    ).toEqual([
      { debitLineNo: 1, creditLineNo: 2, amount: 70 },
      { debitLineNo: 3, creditLineNo: 4, amount: 30 },
    ]);
  });

  it('splits the lines of no pair among themselves (UC 4.17)', () => {
    expect(
      splitIntoPairs([
        inPair(debit(1, 70), 1),
        inPair(credit(2, 70), 1),
        debit(3, 60),
        debit(4, 40),
        credit(5, 50),
        credit(6, 50),
      ]),
    ).toEqual([
      { debitLineNo: 1, creditLineNo: 2, amount: 70 },
      { debitLineNo: 3, creditLineNo: 5, amount: 30 },
      { debitLineNo: 3, creditLineNo: 6, amount: 30 },
      { debitLineNo: 4, creditLineNo: 5, amount: 20 },
      { debitLineNo: 4, creditLineNo: 6, amount: 20 },
    ]);
  });

  it('shares in proportion when both sides have several lines', () => {
    expect(splitIntoPairs([debit(1, 600), debit(2, 400), credit(3, 500), credit(4, 500)])).toEqual([
      { debitLineNo: 1, creditLineNo: 3, amount: 300 },
      { debitLineNo: 1, creditLineNo: 4, amount: 300 },
      { debitLineNo: 2, creditLineNo: 3, amount: 200 },
      { debitLineNo: 2, creditLineNo: 4, amount: 200 },
    ]);
  });

  it('puts the odd dong on the last part', () => {
    expect(splitIntoPairs([debit(1, 100), debit(2, 50), credit(3, 50), credit(4, 100)])).toEqual([
      { debitLineNo: 1, creditLineNo: 3, amount: 33 },
      { debitLineNo: 1, creditLineNo: 4, amount: 67 },
      { debitLineNo: 2, creditLineNo: 3, amount: 17 },
      { debitLineNo: 2, creditLineNo: 4, amount: 33 },
    ]);
  });

  it.each([
    ['uneven amounts', [10, 1, 7], [5, 6, 4, 3]],
    ['a last line too small for the odd dong', [7, 7, 7], [10, 10, 1]],
    [
      'amounts whose product is past the safe integers',
      [9_999_999_999_998, 1],
      [5, 9_999_999_999_994],
    ],
    [
      'ten of the largest amounts a side, whose total is past them too',
      Array.from({ length: 10 }, () => JOURNAL_AMOUNT_MAX),
      [...Array.from({ length: 9 }, () => JOURNAL_AMOUNT_MAX), JOURNAL_AMOUNT_MAX - 1, 1],
    ],
  ])('keeps every line whole on both sides: %s', (_case, debits, credits) => {
    const debitLines = debits.map((amount, index) => debit(index + 1, amount));
    const creditLines = credits.map((amount, index) => credit(index + 101, amount));

    const pairs = splitIntoPairs([...debitLines, ...creditLines]);

    debitLines.forEach((line) => {
      expect(totalOf(pairs, 'debitLineNo', line.lineNo)).toBe(line.debit);
    });
    creditLines.forEach((line) => {
      expect(totalOf(pairs, 'creditLineNo', line.lineNo)).toBe(line.credit);
    });
    expect(pairs.every(({ amount }) => amount > 0)).toBe(true);
  });

  it('loses no dong of the largest amounts, whose total no number holds (BA-Q-090)', () => {
    const side = (count: number, amount: number, last: number) => [
      ...Array.from({ length: count }, () => amount),
      last,
    ];
    const debitLines = side(47, 999_999_999_999_959, 1_646).map((amount, index) =>
      debit(index + 1, amount),
    );
    const creditLines = side(47, 999_999_999_999_994, 1).map((amount, index) =>
      credit(index + 101, amount),
    );

    const pairs = splitIntoPairs([...debitLines, ...creditLines]);

    expect(debitLines.map(({ lineNo }) => totalOf(pairs, 'debitLineNo', lineNo))).toEqual(
      debitLines.map((line) => line.debit),
    );
    expect(creditLines.map(({ lineNo }) => totalOf(pairs, 'creditLineNo', lineNo))).toEqual(
      creditLines.map((line) => line.credit),
    );
  });

  it('reads the lines in the order of their numbers', () => {
    const lines = [debit(1, 100), debit(2, 50), credit(3, 50), credit(4, 100)];

    expect(splitIntoPairs([...lines].reverse())).toEqual(splitIntoPairs(lines));
  });

  it('leaves out what has no other side in a draft that does not balance', () => {
    expect(splitIntoPairs([debit(1, 100), debit(2, 20), credit(3, 80)])).toEqual([
      { debitLineNo: 1, creditLineNo: 3, amount: 80 },
    ]);
    expect(splitIntoPairs([debit(1, 100)])).toEqual([]);
    expect(splitIntoPairs([inPair(debit(1, 100), 1)])).toEqual([]);
    expect(splitIntoPairs([])).toEqual([]);
  });
});

describe('composeContraAccountText (QT-16)', () => {
  it('lists the accounts of the other side, each once and in order', () => {
    const lines = [
      debit(1, 5, '6427'),
      credit(2, 1, '331'),
      credit(3, 2, '1121'),
      credit(4, 2, '331'),
    ];

    expect(lines.map((line) => composeContraAccountText(line, lines))).toEqual([
      '1121, 331',
      '6427',
      '6427',
      '6427',
    ]);
  });

  it('is the other account of the pair on an entry typed in pairs', () => {
    const lines = [
      inPair(debit(1, 5, '6427'), 1),
      inPair(credit(2, 5, '1121'), 1),
      inPair(debit(3, 1, '1331'), 2),
      inPair(credit(4, 1, '331'), 2),
    ];

    expect(lines.map((line) => composeContraAccountText(line, lines))).toEqual([
      '1121',
      '6427',
      '331',
      '1331',
    ]);
  });
});

describe('composeContraAccountText of an entry with pairs and lines of none (UC 4.17)', () => {
  it('names the account of the pair, and the accounts of no pair to a line of none', () => {
    const lines = [
      inPair(debit(1, 5, '3411'), 1),
      inPair(credit(2, 5, '1122'), 1),
      debit(3, 2, '6427'),
      credit(4, 1, '1111'),
      credit(5, 1, '331'),
    ];

    expect(lines.map((line) => composeContraAccountText(line, lines))).toEqual([
      '1122',
      '3411',
      '1111, 331',
      '6427',
      '6427',
    ]);
  });
});

describe('cutInProportion', () => {
  it.each([
    ['one weight', 300_000, [25_000_000], [300_000]],
    ['weights that divide it', 500_000, [15_000_000, 10_000_000], [300_000, 200_000]],
    ['odd dong, which go to the last', 100, [1, 1, 1], [33, 33, 34]],
    ['an amount above the weights', 900_000, [60_000, 40_000], [540_000, 360_000]],
    ['no weight', 100, [], []],
  ])('shares by %s', (_case, amount, weights, shares) => {
    expect(cutInProportion(amount, weights)).toEqual(shares);
  });

  it('stays exact at the largest amount', () => {
    const [first = 0, last = 0] = cutInProportion(JOURNAL_AMOUNT_MAX, [JOURNAL_AMOUNT_MAX, 1]);
    expect(first + last).toBe(JOURNAL_AMOUNT_MAX);
    expect(last).toBe(1);
  });
});
