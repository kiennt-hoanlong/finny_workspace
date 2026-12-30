import { Prisma } from '@prisma/client';
import {
  IFilePairLine,
  mirrorFileRows,
  NO_FILE_ROW,
  pairLinesOfFile,
  withFilePairs,
} from './journal-file-pairs.rules';
import { splitIntoPairs } from './journal-pairs.rules';
import { IMisaPairableLine, splitIntoMisaPairs } from './misa-export-pairs.rules';

const lineOf = (over: Partial<IFilePairLine>): Omit<IFilePairLine, 'lineNo'> => ({
  pairNo: null,
  debit: 0,
  credit: 0,
  entryImportId: 'import-1',
  entryImportRow: null,
  ...over,
});

/** The debit and the credit of a row of a file. */
const rowOf = (entryImportRow: number, amount: number, entryImportId: string | null = 'import-1') =>
  [{ debit: amount }, { credit: amount }].map((side) =>
    lineOf({ ...side, entryImportRow, entryImportId }),
  );

const numbered = (lines: readonly Omit<IFilePairLine, 'lineNo'>[]): IFilePairLine[] =>
  lines.map((line, index) => ({ ...line, lineNo: index + 1 }));

const pairNosOf = (lines: readonly Omit<IFilePairLine, 'lineNo'>[]) =>
  pairLinesOfFile(numbered(lines));

describe('pairLinesOfFile', () => {
  it('pairs the two lines of each row', () => {
    expect(pairNosOf([...rowOf(2, 100), ...rowOf(3, 40)])).toEqual([1, 1, 2, 2]);
  });

  it('leaves an entry typed in Finny as it is', () => {
    const typed = [
      lineOf({ debit: 5, entryImportId: null }),
      lineOf({ credit: 5, entryImportId: null }),
    ];
    expect(pairNosOf(typed)).toEqual([null, null]);
    expect(pairNosOf(typed.map((line) => ({ ...line, pairNo: 7 })))).toEqual([7, 7]);
  });

  it('goes on after the pairs of the draft the rows were added to', () => {
    const paired = rowOf(9, 100).map((line) => ({ ...line, pairNo: 3 }));
    expect(pairNosOf([...paired, ...rowOf(2, 40)])).toEqual([3, 3, 4, 4]);
  });

  it('does not take the same row of two files for one', () => {
    expect(pairNosOf([...rowOf(2, 100), ...rowOf(2, 100, 'import-2')])).toEqual([1, 1, 2, 2]);
  });

  it('leaves out a row whose lines were changed, with what was typed beside them', () => {
    const [debit, credit] = rowOf(2, 100);
    const changed = [
      { ...debit, debit: 100 },
      { ...credit, credit: 60 },
      lineOf({ credit: 40, entryImportId: null }),
    ].map((line) => lineOf(line));
    expect(pairNosOf([...changed, ...rowOf(3, 25)])).toEqual([null, null, null, 1, 1]);
  });

  it('leaves out a row one line of which was deleted', () => {
    const [debit] = rowOf(2, 100);
    expect(pairNosOf([{ ...lineOf({}), ...debit }, lineOf({ credit: 100 })])).toEqual([null, null]);
  });
});

describe('withFilePairs', () => {
  it('has the books split an entry in dollars by its rows, not over all of its lines', () => {
    // The principal of a loan and its interest, paid on one document.
    const lines = withFilePairs(numbered([...rowOf(2, 25_000_000), ...rowOf(3, 1_250_000)]));

    expect(splitIntoPairs(lines)).toEqual([
      { debitLineNo: 1, creditLineNo: 2, amount: 25_000_000 },
      { debitLineNo: 3, creditLineNo: 4, amount: 1_250_000 },
    ]);
  });

  it('keeps everything else a line has', () => {
    const lines = numbered(rowOf(2, 100)).map((line) => ({ ...line, accountCode: '331' }));

    expect(withFilePairs(lines)).toEqual(lines.map((line) => ({ ...line, pairNo: 1 })));
  });
});

describe('mirrorFileRows', () => {
  const [debit, credit] = [{ isDebit: true }, { isDebit: false }];
  const rowNo = (entryImportRow: number) => ({ entryImportId: 'import-1', entryImportRow });
  /** Two rows of a file, then a debit and a credit typed beside them. */
  const original = [
    { ...debit, ...rowNo(2) },
    { ...credit, ...rowNo(2) },
    { ...debit, ...rowNo(3) },
    { ...credit, ...rowNo(3) },
    { ...debit, ...NO_FILE_ROW },
    { ...credit, ...NO_FILE_ROW },
  ];
  const turned = original.map(({ isDebit }) => ({ isDebit: !isDebit }));

  it('has each line of a reversal go by the row of the line it turns around', () => {
    expect(mirrorFileRows(turned, original)).toEqual([
      rowNo(2),
      rowNo(2),
      rowNo(3),
      rowNo(3),
      NO_FILE_ROW,
      NO_FILE_ROW,
    ]);
  });

  it.each([
    ['a line was added', [...turned, debit]],
    ['a line was taken out', turned.slice(1)],
    ['a line was taken out and another added', [...turned.slice(1), debit]],
  ])('tells the row of none once %s', (_case, lines) => {
    expect(mirrorFileRows(lines, original)).toEqual(lines.map(() => NO_FILE_ROW));
  });
});

describe('the rows MISA gets of an entry in dollars made from a file', () => {
  /** Two suppliers paid on one document, each at the rate of its own day. */
  const PAYMENTS = [
    { row: 2, dollars: '1000', rate: '25000', dong: 25_000_000 },
    { row: 3, dollars: '500', rate: '25400', dong: 12_700_000 },
  ];

  const lines = PAYMENTS.flatMap(({ row, dollars, rate, dong }) =>
    rowOf(row, dong).map((line, index) => ({
      ...line,
      accountCode: index === 0 ? '331' : '1122',
      foreignAmount: new Prisma.Decimal(dollars),
      lineExchangeRate: new Prisma.Decimal(rate),
    })),
  ).map((line, index): IFilePairLine & IMisaPairableLine => ({ ...line, lineNo: index + 1 }));

  it('are those of the file, each at its rate', () => {
    const pairNos = pairLinesOfFile(lines);

    const pairs = splitIntoMisaPairs(
      lines.map((line, index) => ({ ...line, pairNo: pairNos[index] ?? null })),
    );

    expect(
      pairs.map(({ debitLineNo, creditLineNo, amount, foreign }) => [
        debitLineNo,
        creditLineNo,
        amount,
        foreign?.amount.toNumber(),
        foreign?.exchangeRate?.toNumber(),
      ]),
    ).toEqual([
      [1, 2, 25_000_000, 1000, 25_000],
      [3, 4, 12_700_000, 500, 25_400],
    ]);
  });
});
