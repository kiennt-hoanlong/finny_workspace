import { computeRetentionCutoffs } from './retention.rules';

describe('computeRetentionCutoffs (QT-49, QT-49a, QT-21b)', () => {
  // 02:00 on 01/01/2038 in Viet Nam.
  const cutoffs = computeRetentionCutoffs(new Date('2037-12-31T19:00:00Z'));

  it('keeps login attempts 2 years and ended sessions 1 year from that moment', () => {
    expect(cutoffs.loginAttemptsBefore.toISOString()).toBe('2035-12-31T19:00:00.000Z');
    expect(cutoffs.sessionsEndedBefore.toISOString()).toBe('2036-12-31T19:00:00.000Z');
  });

  it('keeps a line of 15/03/2027 until the end of 2037, so it goes on 01/01/2038 (QT-49 example)', () => {
    expect(cutoffs.tenYearsBefore).toBe('2028-01-01');
    expect('2027-03-15' < cutoffs.tenYearsBefore).toBe(true);
    expect('2028-01-01' < cutoffs.tenYearsBefore).toBe(false);
  });

  it('reads the year in Viet Nam: at 23:00 UTC on 31/12 it is already the next year', () => {
    expect(computeRetentionCutoffs(new Date('2037-12-31T23:00:00Z')).tenYearsBefore).toBe(
      '2028-01-01',
    );
    expect(computeRetentionCutoffs(new Date('2037-12-31T16:00:00Z')).tenYearsBefore).toBe(
      '2027-01-01',
    );
  });
});
