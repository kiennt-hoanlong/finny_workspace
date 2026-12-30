import { formatPeriods } from './format';

/** The periods of the company from 10/2026 to 03/2027, newest first. */
const PERIODS = [
  '2027-03-01',
  '2027-02-01',
  '2027-01-01',
  '2026-12-01',
  '2026-11-01',
  '2026-10-01',
].map((startDate) => ({ id: startDate, startDate }));

const nameOf = (...months: string[]): string =>
  formatPeriods(
    PERIODS.filter(({ startDate }) => months.includes(startDate.slice(0, 7))),
    PERIODS,
  );

describe('formatPeriods', () => {
  it.each([
    ['one period', ['2027-01'], '01/2027'],
    ['those that follow each other', ['2026-12', '2027-01', '2027-02'], '12/2026 – 02/2027'],
    ['those that do not', ['2026-10', '2027-01', '2027-03'], '10/2026, 01/2027, 03/2027'],
    ['both', ['2026-10', '2026-11', '2027-01', '2027-03'], '10/2026 – 11/2026, 01/2027, 03/2027'],
    ['every period', PERIODS.map(({ startDate }) => startDate.slice(0, 7)), '10/2026 – 03/2027'],
  ])('names %s', (_case, months, name) => {
    expect(nameOf(...months)).toBe(name);
  });

  it('takes the periods chosen in any order, and each once', () => {
    const [march, february] = PERIODS;
    const chosen = [march, february, march].flatMap((period) => period ?? []);
    expect(formatPeriods(chosen, PERIODS)).toBe('02/2027 – 03/2027');
  });
});
