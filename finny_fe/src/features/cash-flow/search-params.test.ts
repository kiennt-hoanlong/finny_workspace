import { accountingOverviewFixture } from '@/test-utils';

import {
  cashFlowSearchParams,
  hasLineFilter,
  resolveCashFlowPeriods,
  toCashFlowLineQuery,
} from './search-params';

import type { TCashFlowParams } from './search-params';

const NO_FILTER: TCashFlowParams = {
  period: [],
  indicator: null,
  source: null,
  cashSource: null,
  internal: false,
  page: 1,
};

describe('cash flow search params', () => {
  const { periods } = accountingOverviewFixture;
  const idsOf = (asked: string[], of = periods): string[] =>
    resolveCashFlowPeriods(of, asked).map(({ id }) => id);

  it('opens on the periods the address names, oldest first (bước 2)', () => {
    expect(idsOf(['ap-2026-12'])).toEqual(['ap-2026-12']);
    expect(idsOf(['ap-2027-01', 'ap-2026-12'])).toEqual(['ap-2026-12', 'ap-2027-01']);
    expect(idsOf(['gone', 'ap-2026-12'])).toEqual(['ap-2026-12']);
  });

  it('opens on the earliest open period when the address names none (bước 1)', () => {
    const [january] = periods;
    const february = { ...january, id: 'ap-2027-02', startDate: '2027-02-01' };
    expect(idsOf([], [february, ...periods] as typeof periods)).toEqual(['ap-2027-01']);
    expect(idsOf(['gone'])).toEqual(['ap-2027-01']);
    expect(idsOf([], [])).toEqual([]);
  });

  it('falls back to the newest period when every one is locked', () => {
    const locked = periods.map((period) => ({ ...period, isLocked: true }));
    expect(idsOf([], locked)).toEqual(['ap-2027-01']);
  });

  it('keeps the periods in one key of the address, which a link to one period fits', () => {
    const { period } = cashFlowSearchParams;
    expect(period.parse('ap-2027-01')).toEqual(['ap-2027-01']);
    expect(period.serialize(['ap-2026-12', 'ap-2027-01'])).toBe('ap-2026-12,ap-2027-01');
  });

  it('sends the periods and only the filters set', () => {
    expect(toCashFlowLineQuery([{ id: 'ap-2026-12' }, { id: 'ap-2027-01' }], NO_FILTER)).toEqual({
      periodId: ['ap-2026-12', 'ap-2027-01'],
      page: 1,
      indicator: undefined,
      source: undefined,
      cashSourceId: undefined,
      internal: undefined,
    });
    expect(hasLineFilter(NO_FILTER)).toBe(false);
    expect(hasLineFilter({ ...NO_FILTER, period: ['ap-2026-12'] })).toBe(false);
    expect(hasLineFilter({ ...NO_FILTER, internal: true })).toBe(true);
    expect(hasLineFilter({ ...NO_FILTER, cashSource: 'fs-vcb-hl' })).toBe(true);
  });
});
