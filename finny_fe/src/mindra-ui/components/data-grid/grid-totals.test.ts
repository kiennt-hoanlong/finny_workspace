import { sumBy } from './grid-totals';

describe('sumBy', () => {
  it('adds the amounts and skips empty ones', () => {
    const lines = [{ amount: 1200000 }, { amount: null }, { amount: 850000 }];
    expect(sumBy(lines, (line) => line.amount)).toBe(2050000);
  });
});
