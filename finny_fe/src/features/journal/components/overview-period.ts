import { getVnTodayIso } from '@/lib';

import type { IAccountingOverviewPeriod } from '@finny/shared';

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
