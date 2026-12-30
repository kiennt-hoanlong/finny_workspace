const VN_DATE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Adds the slashes while the user types: `04122026` → `04/12/2026`. */
export const maskVnDateText = (text: string): string => {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
};

/** `04/12/2026` → `2026-12-04`; null when incomplete or not a real day (31/02). */
export const parseVnDate = (text: string): string | null => {
  const [, day = '', month = '', year = ''] = VN_DATE.exec(text) ?? [];
  if (!year) return null;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const isRealDay =
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day);
  return isRealDay ? `${year}-${month}-${day}` : null;
};

/** `2026-12-04` → `04/12/2026`; empty for anything else. */
export const formatIsoAsVnDate = (iso: string): string => {
  const [, year = '', month = '', day = ''] = ISO_DATE.exec(iso) ?? [];
  return year ? `${day}/${month}/${year}` : '';
};

/**
 * What a `DateInput` holds, read as a day: the ISO date when it is a real one, `null` for an empty
 * box and for a text that is no day (`31/06/2026`, `31/0`). Read a box through this before
 * comparing it, computing from it or sending it.
 */
export const readIsoDate = (value: string | null | undefined): string | null =>
  value && parseVnDate(formatIsoAsVnDate(value)) === value ? value : null;

/** What a `DateInput` holds, as its box shows it: a day as dd/mm/yyyy, any other text as typed. */
export const formatDayText = (value: string | null): string =>
  value ? formatIsoAsVnDate(value) || value : '';

const VN_DAY = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
});

/** Today in Vietnam, wherever the computer is set, as ISO; the day of `now` when it is given. */
export const getVnTodayIso = (now = new Date()): string => parseVnDate(VN_DAY.format(now)) ?? '';
