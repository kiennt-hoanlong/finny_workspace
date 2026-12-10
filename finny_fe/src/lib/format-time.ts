/** The books are kept in Vietnam time (UTC+7), wherever the computer is set. */
const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/**
 * The time of day as `HH:mm` on the 24-hour clock: `09:20`. In the browser's time zone, unless
 * `timeZone` names another one.
 */
export const formatClockTime = (date: Date, locale: string, timeZone?: string): string =>
  new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(date);

const VN_DATE = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: VN_TIME_ZONE,
});

/** A day as the books write it, whatever the language of the page, in Vietnam time: `15/01/2027`. */
export const formatVnDate = (date: Date): string => VN_DATE.format(date);

/**
 * A moment as the books write it: the day, then the time on the 24-hour clock, in Vietnam time:
 * `05/01/2027 09:00`.
 */
export const formatVnDateTime = (date: Date): string =>
  `${formatVnDate(date)} ${formatClockTime(date, 'vi', VN_TIME_ZONE)}`;
/** The time of day as `HH:mm` on the 24-hour clock, in the browser's time zone: `09:20`. */
export const formatClockTime = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    date,
  );

const pad = (value: number): string => String(value).padStart(2, '0');

/** A moment as `dd/MM/yyyy HH:mm` in the browser's time zone, whatever the language: `08/01/2027 17:42`. */
export const formatDateTime = (date: Date): string => {
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
