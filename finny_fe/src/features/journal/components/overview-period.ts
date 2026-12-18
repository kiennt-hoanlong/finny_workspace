import { getVnTodayIso } from '@/lib';

import type { IAccountingOverviewPeriod } from '@finny/shared';

/** A calendar day `yyyy-mm-dd` as the month the books name a period by: `01/2027`. */
export const formatMonth = (day: string): string => `${day.slice(5, 7)}/${day.slice(0, 4)}`;

/**
 * The last day the figures of the period can hold: today while the period runs, its last day once
 * it is over. `null` for a period that has not started: it holds nothing to date.
 */
export const getFiguresDay = (
  { startDate, endDate }: IAccountingOverviewPeriod,
  today = getVnTodayIso(),
): string | null => {
  if (today < startDate) return null;
  return today > endDate ? endDate : today;
};
