import {
  nightlyRunFixture,
  recalculationRunFixture,
  recalculationRunWithRemainderFixture,
  runningRecalculationRunFixture,
} from '@/test-utils';

import {
  formatAmount,
  formatIncidentPeriod,
  formatMoment,
  formatRunDay,
  listsClosedLines,
} from './format';

describe('reconciliation format', () => {
  it('names the period of an incident by its month', () => {
    expect(formatIncidentPeriod('2026-12')).toBe('12/2026');
  });

  it('writes the moments of a run in Vietnam time', () => {
    expect(formatRunDay(nightlyRunFixture)).toBe('28/01/2027');
    expect(formatMoment(nightlyRunFixture.startedAt)).toBe('28/01/2027 23:00');
    expect(formatMoment(null)).toBe('');
  });

  it('keeps the sign of a difference', () => {
    expect(formatAmount(-200_000)).toBe('-200.000');
    expect(formatAmount(35_400_000)).toBe('35.400.000');
  });

  it('lists the closed lines only for a recalculation after which nothing differs', () => {
    expect(listsClosedLines(recalculationRunFixture)).toBe(true);
    expect(listsClosedLines(recalculationRunWithRemainderFixture)).toBe(false);
    expect(listsClosedLines(runningRecalculationRunFixture)).toBe(false);
    expect(listsClosedLines({ ...nightlyRunFixture, discrepancyCount: 0 })).toBe(false);
  });
});
