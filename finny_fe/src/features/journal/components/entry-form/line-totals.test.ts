import { getLineTotals } from './line-totals';

const MOST = 999_999_999_999_999;

const debitOf = (debit: number | null) => ({ debit, credit: null });
const creditOf = (credit: number | null) => ({ debit: null, credit });

describe('getLineTotals', () => {
  it('adds each side up and tells how far apart they are, whichever is larger', () => {
    const lines = [debitOf(30_000_000), creditOf(33_000_000), debitOf(1_000_000), debitOf(null)];

    expect(getLineTotals(lines)).toEqual({
      debit: 31_000_000n,
      credit: 33_000_000n,
      difference: 2_000_000n,
    });
    expect(getLineTotals([debitOf(5), creditOf(3)]).difference).toBe(2n);
    expect(getLineTotals([]).difference).toBe(0n);
  });

  it('sees the last dong of sums past what a number holds', () => {
    const lines = Array.from({ length: 10 }, () => [debitOf(MOST), creditOf(MOST)]).flat();

    expect(getLineTotals(lines).difference).toBe(0n);
    expect(getLineTotals([...lines, debitOf(1)]).difference).toBe(1n);
  });
});
