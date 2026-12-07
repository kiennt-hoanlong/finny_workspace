/*
 * Calendar days as ISO strings (`YYYY-MM-DD`). The arithmetic runs in UTC so no time zone or
 * daylight saving change ever shifts a day.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const toUtc = (iso: string): Date => {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

const toIso = (date: Date): string => date.toISOString().slice(0, 10);

const getDaysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** `{ year, month }` (month 1–12) of an ISO day. */
export const getMonthOf = (iso: string) => {
  const date = toUtc(iso);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
};

export const addDays = (iso: string, days: number): string =>
  toIso(new Date(toUtc(iso).getTime() + days * DAY_MS));

/** Same day of another month, or the last day when that month is shorter (31/01 → 28/02). */
export const addMonths = (iso: string, months: number): string => {
  const date = toUtc(iso);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const year = target.getUTCFullYear();
  const month = target.getUTCMonth() + 1;
  const day = Math.min(date.getUTCDate(), getDaysInMonth(year, month));
  return toIso(new Date(Date.UTC(year, month - 1, day)));
};

/** 0 for Monday … 6 for Sunday: Vietnamese weeks start on Monday. */
const getWeekdayIndex = (iso: string) => (toUtc(iso).getUTCDay() + 6) % 7;

export const startOfWeek = (iso: string) => addDays(iso, -getWeekdayIndex(iso));
export const endOfWeek = (iso: string) => addDays(iso, 6 - getWeekdayIndex(iso));

/**
 * Weeks (Monday to Sunday) covering a month (1–12), with the days of the months around it:
 * 4 to 6 rows.
 */
export const getMonthWeeks = (year: number, month: number): string[][] => {
  const first = toIso(new Date(Date.UTC(year, month - 1, 1)));
  const last = toIso(new Date(Date.UTC(year, month - 1, getDaysInMonth(year, month))));
  const start = startOfWeek(first);
  const weekCount =
    Math.round((toUtc(endOfWeek(last)).getTime() - toUtc(start).getTime()) / DAY_MS + 1) / 7;
  return Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: 7 }, (__, day) => addDays(start, week * 7 + day)),
  );
};

/** Today on the user's own calendar (local time), as ISO. */
export const getTodayIso = (now = new Date()): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
    .join('-');

/** The day moved inside [min, max] when bounds are given. ISO strings compare as dates. */
export const clampIsoDate = (iso: string, min?: string, max?: string): string => {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
};

/**
 * Day the focus moves to for a key of the WAI-ARIA date picker grid: arrows by day and week,
 * Home/End to the week's ends, PageUp/PageDown by month (by year with Shift).
 */
export const getNextFocusDate = (iso: string, key: string, shiftKey: boolean) => {
  const moves: Record<string, () => string> = {
    ArrowLeft: () => addDays(iso, -1),
    ArrowRight: () => addDays(iso, 1),
    ArrowUp: () => addDays(iso, -7),
    ArrowDown: () => addDays(iso, 7),
    Home: () => startOfWeek(iso),
    End: () => endOfWeek(iso),
    PageUp: () => addMonths(iso, shiftKey ? -12 : -1),
    PageDown: () => addMonths(iso, shiftKey ? 12 : 1),
  };
  return moves[key]?.();
};
