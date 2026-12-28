import { composeHistoryQuery, DATE_INVALID_KEY, dayBoxSchema } from './schemas';

describe('dayBoxSchema (MSG-CHUNG-16)', () => {
  it('takes an empty box and a real day', () => {
    expect(
      [null, '2027-06-30', '2028-02-29'].map((day) => dayBoxSchema.safeParse(day).success),
    ).toEqual([true, true, true]);
  });

  it.each(['31/0', '31/06/2027', '2027-02-29'])('refuses %s', (text) => {
    expect(dayBoxSchema.safeParse(text).error?.issues.map(({ message }) => message)).toEqual([
      DATE_INVALID_KEY,
    ]);
  });
});

describe('composeHistoryQuery', () => {
  it('asks for the real days only (FIN-01 US-07 E31)', () => {
    expect(
      composeHistoryQuery({ from: '31/06/2027', to: '2027-06-30' }, { page: 1, limit: 20 }),
    ).toBe('page=1&limit=20&to=2027-06-30');
  });
});
