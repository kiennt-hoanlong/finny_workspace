/** Vietnam keeps UTC+7 all year: there is no daylight saving to follow. */
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** A time of day in Vietnam, when a daily job is due. */
export interface IDailyTime {
  hour: number;
  minute: number;
}

/** A job due every few minutes: 5 is due at :00, :05, :10 and so on of each hour. */
export interface IEveryMinutes {
  everyMinutes: number;
}

/** A job due once a week: a day of the week (0 Sunday, 1 Monday…) and a time in Vietnam. */
export interface IWeeklyTime extends IDailyTime {
  weekday: number;
}

/** When a job is due: once a day or once a week at a time in Vietnam, or every few minutes. */
export type TJobTime = IDailyTime | IWeeklyTime | IEveryMinutes;

const WEEK_DAYS = 7;

/** The latest moment at or before `now` when a job due weekly `at` that day and time was due. */
const lastWeeklyDueTime = (now: Date, at: IWeeklyTime): Date => {
  let due = lastDueTime(now, at);
  // The day of the week of the moment in Vietnam; moving back a day keeps the time of day.
  while (new Date(due.getTime() + VIETNAM_OFFSET_MS).getUTCDay() !== at.weekday) {
    due = new Date(due.getTime() - DAY_MS);
  }
  return due;
};

/**
 * A weekly time written as a cron expression, `minute hour * * weekday` (`15 8 * * 1`): the only
 * form a weekly job takes from the environment. `null` for any other.
 */
export const parseWeeklyCron = (cron: string): IWeeklyTime | null => {
  const match = /^(\d{1,2}) (\d{1,2}) \* \* (\d)$/.exec(cron.trim());
  if (!match) {
    return null;
  }
  const [minute, hour, weekday] = match.slice(1).map(Number) as [number, number, number];
  return minute < 60 && hour < 24 && weekday < WEEK_DAYS ? { weekday, hour, minute } : null;
};

/** The latest moment at or before `now` when a job due daily `at` that time was due. */
export const lastDueTime = (now: Date, { hour, minute }: IDailyTime): Date => {
  const local = new Date(now.getTime() + VIETNAM_OFFSET_MS);
  const dueToday =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hour, minute) -
    VIETNAM_OFFSET_MS;
  return new Date(dueToday <= now.getTime() ? dueToday : dueToday - DAY_MS);
};

/**
 * The latest moment at or before `now` when a job due `at` was due. Vietnam is a whole number of
 * hours from UTC, so the minutes of a job due every few minutes are the same in both.
 */
export const lastDueTimeOf = (now: Date, at: TJobTime): Date => {
  if ('everyMinutes' in at) {
    const periodMs = at.everyMinutes * MINUTE_MS;
    return new Date(Math.floor(now.getTime() / periodMs) * periodMs);
  }
  return 'weekday' in at ? lastWeeklyDueTime(now, at) : lastDueTime(now, at);
};

/** The day of `moment` in Vietnam, counted from 01/01/1970: two moments of one day share it. */
export const vietnamDay = (moment: Date): number =>
  Math.floor((moment.getTime() + VIETNAM_OFFSET_MS) / DAY_MS);

/** The day `moment` falls on in Vietnam, written yyyy-mm-dd. */
export const vietnamDayString = (moment: Date): string =>
  new Date(moment.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);

/** The first moment of `day`, a day in Vietnam written yyyy-mm-dd. */
export const vietnamDayStart = (day: string): Date => new Date(`${day}T00:00:00+07:00`);

/** The first moment after `day`, a day in Vietnam written yyyy-mm-dd: where the day ends. */
export const vietnamDayEnd = (day: string): Date =>
  new Date(vietnamDayStart(day).getTime() + DAY_MS);
