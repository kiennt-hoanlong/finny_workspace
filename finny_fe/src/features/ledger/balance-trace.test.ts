import { accountingOverviewFixture, trialBalanceFixture } from '@/test-utils';

import {
  BALANCE_COLUMNS,
  formatMonthRange,
  getBalanceTabPaths,
  getTraceDays,
  isTraced,
  TRACE_STATE,
} from './balance-trace';

const { range } = trialBalanceFixture;

describe('getTraceDays', () => {
  it('leads a figure of the periods to their days', () => {
    const ofThePeriods = BALANCE_COLUMNS.filter((column) => !column.startsWith('opening'));

    expect(ofThePeriods.map((column) => getTraceDays(range, column))).toEqual(
      ofThePeriods.map(() => ({ from: '2027-01-01', to: '2027-01-31' })),
    );
  });

  it('leads an opening balance to the days before the periods (UC 4.9, 1b)', () => {
    expect(getTraceDays(range, 'openingDebit')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(getTraceDays(range, 'openingCredit')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('leads an opening balance of the first period on Finny nowhere (UC 4.9, 1a)', () => {
    const first = { ...range, isFirstPeriod: true, previousRange: null };

    expect(getTraceDays(first, 'openingDebit')).toBeNull();
    expect(getTraceDays(first, 'closingDebit')).toEqual({ from: '2027-01-01', to: '2027-01-31' });
  });
});

describe('the months of a range', () => {
  it('names one month once and two months as a range', () => {
    expect(formatMonthRange('2027-01-01', '2027-01-31')).toBe('01/2027');
    expect(formatMonthRange('2026-12-01', '2027-01-01')).toBe('12/2026 – 01/2027');
  });
});

describe('getBalanceTabPaths', () => {
  it('carries the periods on screen to the other tab', () => {
    const [january, december] = accountingOverviewFixture.periods;
    if (!january || !december) throw new Error('the overview fixture lost its periods');

    expect(getBalanceTabPaths({ from: december, to: january })).toEqual({
      trialBalance: '/ledger/balances?fromPeriod=ap-2026-12&toPeriod=ap-2027-01',
      partyBalances: '/ledger/party-balances?fromPeriod=ap-2026-12&toPeriod=ap-2027-01',
    });
  });

  it('opens each tab bare for a company without a period', () => {
    expect(getBalanceTabPaths(null)).toEqual({
      trialBalance: '/ledger/balances',
      partyBalances: '/ledger/party-balances',
    });
  });
});

describe('isTraced', () => {
  it('reads the state a trace leaves, and nothing else', () => {
    expect(isTraced(TRACE_STATE)).toBe(true);
    expect(isTraced({ trace: 'yes' })).toBe(false);
    expect(isTraced(null)).toBe(false);
    expect(isTraced(undefined)).toBe(false);
  });
});
