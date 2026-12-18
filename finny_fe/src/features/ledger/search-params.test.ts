import { movePeriodRange, resolvePeriodRange } from './search-params';

import type { IAccountingOverviewPeriod } from '@finny/shared';

const period = (month: string): IAccountingOverviewPeriod => ({
  id: `ap-${month}`,
  fiscalYear: Number(month.slice(0, 4)),
  startDate: `${month}-01`,
  endDate: `${month}-28`,
  isLocked: false,
});

const FEBRUARY = period('2027-02');
const JANUARY = period('2027-01');
const DECEMBER = period('2026-12');
// Newest first, as the overview gives them.
const PERIODS = [FEBRUARY, JANUARY, DECEMBER];
const NOTHING = { fromPeriod: null, toPeriod: null };

describe('resolvePeriodRange', () => {
  it('opens on the current period when the address names none', () => {
    expect(resolvePeriodRange(PERIODS, JANUARY.id, NOTHING)).toEqual({
      from: JANUARY,
      to: JANUARY,
    });
  });

  it('opens on the newest period when the company has no current one', () => {
    expect(resolvePeriodRange(PERIODS, null, NOTHING)).toEqual({ from: FEBRUARY, to: FEBRUARY });
  });

  it('takes the two ends the address names', () => {
    const asked = { fromPeriod: DECEMBER.id, toPeriod: FEBRUARY.id };

    expect(resolvePeriodRange(PERIODS, JANUARY.id, asked)).toEqual({
      from: DECEMBER,
      to: FEBRUARY,
    });
  });

  it('gives an end left out, or not of the company, the other end', () => {
    expect(
      resolvePeriodRange(PERIODS, JANUARY.id, { fromPeriod: DECEMBER.id, toPeriod: null }),
    ).toEqual({ from: DECEMBER, to: DECEMBER });
    expect(
      resolvePeriodRange(PERIODS, JANUARY.id, { fromPeriod: 'ap-unknown', toPeriod: FEBRUARY.id }),
    ).toEqual({ from: FEBRUARY, to: FEBRUARY });
  });

  it('swaps two ends given the wrong way round', () => {
    const asked = { fromPeriod: FEBRUARY.id, toPeriod: DECEMBER.id };

    expect(resolvePeriodRange(PERIODS, JANUARY.id, asked)).toEqual({
      from: DECEMBER,
      to: FEBRUARY,
    });
  });

  it('has no range for a company without a period', () => {
    expect(resolvePeriodRange([], null, NOTHING)).toBeNull();
  });
});

describe('movePeriodRange', () => {
  const range = { from: JANUARY, to: JANUARY };

  it('moves one end and leaves the other when they stay in order', () => {
    expect(movePeriodRange(range, 'from', DECEMBER)).toEqual({
      fromPeriod: DECEMBER.id,
      toPeriod: JANUARY.id,
    });
    expect(movePeriodRange(range, 'to', FEBRUARY)).toEqual({
      fromPeriod: JANUARY.id,
      toPeriod: FEBRUARY.id,
    });
  });

  it('brings the other end along when the order would break', () => {
    expect(movePeriodRange(range, 'from', FEBRUARY)).toEqual({
      fromPeriod: FEBRUARY.id,
      toPeriod: FEBRUARY.id,
    });
    expect(movePeriodRange(range, 'to', DECEMBER)).toEqual({
      fromPeriod: DECEMBER.id,
      toPeriod: DECEMBER.id,
    });
  });
});
