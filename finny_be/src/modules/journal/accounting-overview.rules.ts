import {
  CATCH_UP_LAST_DAY,
  IAccountingCatchUpRange,
  IAccountingOverviewPeriod,
} from '@finny/shared';

/**
 * The period the "Kế toán" page opens on: the one `today` falls in, else the newest one that has
 * started, else the first one to come. `null` for a company without periods.
 */
export const pickCurrentPeriodId = (
  periods: readonly IAccountingOverviewPeriod[],
  today: string,
): string | null => {
  const newestFirst = [...periods].sort((a, b) => b.startDate.localeCompare(a.startDate));
  const started = newestFirst.find(({ startDate }) => startDate <= today);
  return (started ?? newestFirst.at(-1))?.id ?? null;
};

/** QT-82: from the first period kept on Finny to 12/2026; `null` when that leaves no day. */
export const composeCatchUpRange = (
  firstPeriodStart: string | null,
): IAccountingCatchUpRange | null =>
  firstPeriodStart !== null && firstPeriodStart <= CATCH_UP_LAST_DAY
    ? { from: firstPeriodStart, to: CATCH_UP_LAST_DAY }
    : null;
