import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

/** A calendar day `yyyy-mm-dd` as the month the books name a period by: `10/2027`. */
export const formatPeriodMonth = (day: string): string => `${day.slice(5, 7)}/${day.slice(0, 4)}`;

/** Two calendar days `yyyy-mm-dd` as the books write a range: `01/01/2027 – 31/01/2027`. */
export const formatDayRange = (from: string, to: string): string =>
  `${formatIsoAsVnDate(from)} – ${formatIsoAsVnDate(to)}`;

/** An amount of a debit or credit column: `30.000.000`, and nothing on the side that holds none. */
export const formatBookAmount = (amount: number): string =>
  amount === 0 ? '' : formatVnNumber(amount, 0);
