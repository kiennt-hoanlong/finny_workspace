/** The time of day as `HH:mm` on the 24-hour clock, in the browser's time zone: `09:20`. */
export const formatClockTime = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    date,
  );
