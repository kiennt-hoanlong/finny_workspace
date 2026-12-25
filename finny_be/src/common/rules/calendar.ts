/**
 * Calendar dates (`YYYY-MM-DD`) as people in Viet Nam read them: a resignation date, the day a job
 * runs for, a retention deadline. Plain strings, so no time zone slips into a comparison.
 */
export const BUSINESS_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const DAY_MS = 24 * 60 * 60 * 1000;

const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day it is in Viet Nam at that moment. */
export const calendarDateOf = (moment: Date): string => dateFormat.format(moment);

const toUtcMidnight = (date: string): number => Date.parse(`${date}T00:00:00Z`);

/** A `@db.Date` column as Prisma reads it, back to `YYYY-MM-DD`. */
export const calendarDateOfColumn = (column: Date): string => column.toISOString().slice(0, 10);

/** `YYYY-MM-DD` as Prisma writes a `@db.Date` column. */
export const columnOfCalendarDate = (date: string): Date => new Date(toUtcMidnight(date));

/** As a person reads it, `20/01/2027`. */
export const formatDay = (date: string): string => {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
};

const fromUtcMidnight = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export const addDays = (date: string, days: number): string =>
  fromUtcMidnight(toUtcMidnight(date) + days * DAY_MS);

/** `to` minus `from`, in calendar days. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((toUtcMidnight(to) - toUtcMidnight(from)) / DAY_MS);

export const firstOfMonth = (date: string): string => `${date.slice(0, 7)}-01`;

/** Day 0 of the next month is the last day of this one. */
export const lastOfMonth = (date: string): string =>
  fromUtcMidnight(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0));

/** The same day `months` later; a day the month does not have becomes its last one. */
export const addMonths = (date: string, months: number): string => {
  const first = fromUtcMidnight(
    Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + months, 1),
  );
  const last = lastOfMonth(first);
  const sameDay = `${first.slice(0, 7)}-${date.slice(8, 10)}`;
  return sameDay > last ? last : sameDay;
};

/**
 * The first day after the year that holds `date`, `years` later (QT-49 b): a line of 15/03/2027 is
 * kept to the end of 2037 and goes from 01/01/2038. The fiscal year is the calendar year until
 * FIN-02 declares fiscal years (QT-49 d).
 */
export const endOfFiscalYearPlus = (date: string, years: number): string =>
  `${Number(date.slice(0, 4)) + years + 1}-01-01`;
