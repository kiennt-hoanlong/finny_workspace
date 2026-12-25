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

/** Today in Vietnam time, as ISO: `2027-02-05`. The day of `now` when it is given. */
export const getVnTodayIso = (now = new Date()): string => {
  const [day = '', month = '', year = ''] = formatVnDate(now).split('/');
  return `${year}-${month}-${day}`;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Calendar days in Vietnam time from `moment` to `now`: 1 once its midnight has passed. */
export const getVnDaysSince = (moment: Date, now = new Date()): number =>
  // Two ISO days are read as midnights in UTC, so whole days lie between them.
  (Date.parse(getVnTodayIso(now)) - Date.parse(getVnTodayIso(moment))) / MS_PER_DAY;

/**
 * A moment as the books write it: the day, then the time on the 24-hour clock, in Vietnam time:
 * `05/01/2027 09:00`.
 */
export const formatVnDateTime = (date: Date): string =>
  `${formatVnDate(date)} ${formatClockTime(date, 'vi', VN_TIME_ZONE)}`;

/** The time of day on the 24-hour clock, in Vietnam time: `09:20`. */
export const formatVnTime = (date: Date): string => formatClockTime(date, 'vi', VN_TIME_ZONE);

const VN_SECONDS = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZone: VN_TIME_ZONE,
});

/** A moment to the second, in Vietnam time: `12/01/2027 09:05:41`. */
export const formatVnDateTimeSeconds = (date: Date): string =>
  `${formatVnDate(date)} ${VN_SECONDS.format(date)}`;

const ISO_MOMENT = /^\d{4}-\d{2}-\d{2}T/;

/**
 * An ISO moment a refusal quotes, as the "changed since read" sentence writes it, in Vietnam time:
 * `10:05 12/01/2027`. Any other text is kept as it came.
 */
export const formatVnMomentText = (value: string): string => {
  // `Date` reads other spellings too, and reads them wrong (12/01 as December): ISO only.
  if (!ISO_MOMENT.test(value)) return value;
  const moment = new Date(value);
  if (Number.isNaN(moment.getTime())) return value;
  return `${formatVnTime(moment)} ${formatVnDate(moment)}`;
};
