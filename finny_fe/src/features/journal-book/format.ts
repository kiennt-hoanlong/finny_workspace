import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

/** Two calendar days `yyyy-mm-dd` as the books write a range: `01/01/2027 – 31/01/2027`. */
export const formatDayRange = (from: string, to: string): string =>
  `${formatIsoAsVnDate(from)} – ${formatIsoAsVnDate(to)}`;

/** An amount of a debit or credit column: `30.000.000`, and nothing on the side that holds none. */
export const formatBookAmount = (amount: number): string =>
  amount === 0 ? '' : formatVnNumber(amount, 0);
