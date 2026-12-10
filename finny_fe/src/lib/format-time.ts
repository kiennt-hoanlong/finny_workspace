/** The time of day as `HH:mm` on the 24-hour clock, in the browser's time zone: `09:20`. */
export const formatClockTime = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    date,
  );

/** The books are kept in Vietnam time (UTC+7), wherever the computer is set. */
const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const VN_DATE = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: VN_TIME_ZONE,
});

/** A day as the books write it, whatever the language of the page, in Vietnam time: `15/01/2027`. */
export const formatVnDate = (date: Date): string => VN_DATE.format(date);
