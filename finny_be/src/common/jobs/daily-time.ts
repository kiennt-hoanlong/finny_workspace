/** Vietnam keeps UTC+7 all year: there is no daylight saving to follow. */
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A time of day in Vietnam, when a daily job is due. */
export interface IDailyTime {
  hour: number;
  minute: number;
}

/** The latest moment at or before `now` when a job due daily `at` that time was due. */
export const lastDueTime = (now: Date, { hour, minute }: IDailyTime): Date => {
  const local = new Date(now.getTime() + VIETNAM_OFFSET_MS);
  const dueToday =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hour, minute) -
    VIETNAM_OFFSET_MS;
  return new Date(dueToday <= now.getTime() ? dueToday : dueToday - DAY_MS);
};

/** The day of `moment` in Vietnam, counted from 01/01/1970: two moments of one day share it. */
export const vietnamDay = (moment: Date): number =>
  Math.floor((moment.getTime() + VIETNAM_OFFSET_MS) / DAY_MS);
