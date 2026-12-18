import { IAccountingOverviewPeriod } from '@finny/shared';
import { composeCatchUpRange, pickCurrentPeriodId } from './accounting-overview.rules';

const month = (id: string, yearMonth: string, lastDay: string): IAccountingOverviewPeriod => ({
  id,
  fiscalYear: Number(yearMonth.slice(0, 4)),
  startDate: `${yearMonth}-01`,
  endDate: `${yearMonth}-${lastDay}`,
  isLocked: false,
});

const PERIODS = [
  month('feb', '2027-02', '28'),
  month('jan', '2027-01', '31'),
  month('dec', '2026-12', '31'),
];

describe('pickCurrentPeriodId', () => {
  it('takes the period today falls in, on its first and on its last day', () => {
    expect(pickCurrentPeriodId(PERIODS, '2027-01-01')).toBe('jan');
    expect(pickCurrentPeriodId(PERIODS, '2027-01-31')).toBe('jan');
  });

  it('takes the newest period that has started when today is after the last one', () => {
    expect(pickCurrentPeriodId(PERIODS, '2027-06-15')).toBe('feb');
  });

  it('takes the first period to come when none has started', () => {
    expect(pickCurrentPeriodId(PERIODS, '2026-07-01')).toBe('dec');
  });

  it('does not depend on the order of the periods', () => {
    expect(pickCurrentPeriodId([...PERIODS].reverse(), '2027-01-15')).toBe('jan');
  });

  it('is null for a company without periods', () => {
    expect(pickCurrentPeriodId([], '2027-01-15')).toBeNull();
  });
});

describe('composeCatchUpRange (QT-82)', () => {
  it('runs from the first period on Finny to 12/2026', () => {
    expect(composeCatchUpRange('2025-07-01')).toEqual({ from: '2025-07-01', to: '2026-12-31' });
    expect(composeCatchUpRange('2026-12-01')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('is null for a company that starts in 2027 or has no first period yet', () => {
    expect(composeCatchUpRange('2027-01-01')).toBeNull();
    expect(composeCatchUpRange(null)).toBeNull();
  });
});
