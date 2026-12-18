import { accountingOverviewFixture } from '@/test-utils';

import { hasLineFilter, resolveCashFlowPeriod, toCashFlowLineQuery } from './search-params';

import type { TCashFlowParams } from './search-params';

const NO_FILTER: TCashFlowParams = {
  period: null,
  indicator: null,
  source: null,
  cashSource: null,
  internal: false,
  page: 1,
};

describe('cash flow search params', () => {
  const { periods } = accountingOverviewFixture;

  it('opens on the period the address names, else the earliest open one (bước 1)', () => {
    expect(resolveCashFlowPeriod(periods, 'ap-2026-12')?.id).toBe('ap-2026-12');
    expect(resolveCashFlowPeriod(periods, null)?.id).toBe('ap-2027-01');
    expect(resolveCashFlowPeriod(periods, 'gone')?.id).toBe('ap-2027-01');
    expect(resolveCashFlowPeriod([], null)).toBeNull();
  });

  it('falls back to the newest period when every one is locked', () => {
    const locked = periods.map((period) => ({ ...period, isLocked: true }));
    expect(resolveCashFlowPeriod(locked, null)?.id).toBe(periods[0]?.id);
  });

  it('sends only the filters set', () => {
    expect(toCashFlowLineQuery('ap-2027-01', NO_FILTER)).toEqual({
      periodId: 'ap-2027-01',
      page: 1,
      indicator: undefined,
      source: undefined,
      cashSourceId: undefined,
      internal: undefined,
    });
    expect(hasLineFilter(NO_FILTER)).toBe(false);
    expect(hasLineFilter({ ...NO_FILTER, internal: true })).toBe(true);
    expect(hasLineFilter({ ...NO_FILTER, cashSource: 'fs-vcb-hl' })).toBe(true);
  });
});
