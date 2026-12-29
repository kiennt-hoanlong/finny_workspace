import {
  chooseLedgerDays,
  composeLedgerRange,
  ILedgerPeriod,
  liesInPeriods,
} from './ledger-range.rules';

const december: ILedgerPeriod = { id: 'dec', startDate: '2026-12-01', endDate: '2026-12-31' };
const january: ILedgerPeriod = { id: 'jan', startDate: '2027-01-01', endDate: '2027-01-31' };
const february: ILedgerPeriod = { id: 'feb', startDate: '2027-02-01', endDate: '2027-02-28' };
const periods = [december, january, february];

describe('chooseLedgerDays', () => {
  it('takes two days as they are, one day included', () => {
    expect(chooseLedgerDays({ from: '2027-01-10', to: '2027-01-10' }, periods)).toEqual({
      kind: 'days',
      days: { from: '2027-01-10', to: '2027-01-10' },
    });
  });

  it('goes from the first day of one period to the last day of the other', () => {
    expect(chooseLedgerDays({ fromPeriodId: 'dec', toPeriodId: 'feb' }, periods)).toEqual({
      kind: 'days',
      days: { from: '2026-12-01', to: '2027-02-28' },
    });
  });

  it.each([
    ['nothing', {}],
    [
      'both kinds',
      { from: '2027-01-01', to: '2027-01-31', fromPeriodId: 'jan', toPeriodId: 'jan' },
    ],
    ['half of each', { from: '2027-01-01', toPeriodId: 'jan' }],
    ['one day', { from: '2027-01-01' }],
    ['one period', { toPeriodId: 'jan' }],
    ['days backwards', { from: '2027-01-02', to: '2027-01-01' }],
    ['periods backwards', { fromPeriodId: 'feb', toPeriodId: 'jan' }],
    ['a period of someone else', { fromPeriodId: 'jan', toPeriodId: 'other' }],
  ])('refuses %s', (_name, ask) => {
    expect(chooseLedgerDays(ask, periods).kind).toBe('invalid');
  });
});

describe('liesInPeriods', () => {
  it.each([
    ['a period', '2027-01-01', '2027-01-31', true],
    ['a part of one', '2027-01-10', '2027-01-10', true],
    ['parts of two and one between them', '2026-12-31', '2027-02-01', true],
    ['the day before the first period', '2026-11-30', '2026-12-31', false],
    ['the day after the last period', '2027-02-01', '2027-03-01', false],
    ['days after all of them', '2027-04-01', '2027-04-30', false],
  ])('answers for %s', (_days, from, to, expected) => {
    expect(liesInPeriods({ from, to }, periods)).toBe(expected);
  });

  it('sees a gap between two periods', () => {
    expect(liesInPeriods({ from: '2026-12-01', to: '2027-02-28' }, [december, february])).toBe(
      false,
    );
  });
});

describe('composeLedgerRange', () => {
  it('has the period before bring the balance of a whole period', () => {
    expect(composeLedgerRange({ from: '2027-01-01', to: '2027-01-31' }, periods)).toEqual({
      from: '2027-01-01',
      to: '2027-01-31',
      startsPeriod: true,
      endsPeriod: true,
      isFirstPeriod: false,
      previousRange: { from: '2026-12-01', to: '2026-12-31' },
    });
  });

  it('has the days before in the same period bring that of a part of one', () => {
    expect(composeLedgerRange({ from: '2027-01-10', to: '2027-02-15' }, periods)).toMatchObject({
      startsPeriod: false,
      endsPeriod: false,
      isFirstPeriod: false,
      previousRange: { from: '2027-01-01', to: '2027-01-09' },
    });
  });

  it.each(['2026-12-01', '2026-11-15'])('has nothing before the first period: %s', (from) => {
    expect(composeLedgerRange({ from, to: '2026-12-31' }, periods)).toMatchObject({
      isFirstPeriod: true,
      previousRange: null,
    });
  });

  it('answers for a company without any period', () => {
    expect(composeLedgerRange({ from: '2027-01-01', to: '2027-01-31' }, [])).toMatchObject({
      startsPeriod: false,
      endsPeriod: false,
      isFirstPeriod: true,
      previousRange: null,
    });
  });
});
