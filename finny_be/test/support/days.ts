import { calendarDateOf } from '../../src/common/rules/calendar';

/**
 * What a date box may hold that is no real day (FIN-02 US-02, MSG-CHUNG-16): dd/mm/yyyy, a day off the
 * calendar, and a day with a time. A write takes none of them and keeps what it had.
 */
export const UNREAL_DAYS = ['31/06/2027', '2027-06-31', '2027-02-29', '2027-06-30T10:00:00Z'];

/**
 * A moment in the calendar month after `now`, as Viet Nam counts days: the day a job that reports
 * "last month" must run on to cover the month of `now`. Adding a fixed number of days to `now`
 * skips a month from the 31st.
 */
export const aDayOfNextMonth = (now: Date = new Date()): Date => {
  const [year, month] = calendarDateOf(now).split('-').map(Number) as [number, number];
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`;
  // Noon in Viet Nam, far from either end of the day.
  return new Date(`${next}-15T05:00:00.000Z`);
};
