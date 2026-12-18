import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

/** Two calendar days `yyyy-mm-dd` as the books write a range: `01/01/2027 – 31/01/2027`. */
export const formatDayRange = (from: string, to: string): string =>
  `${formatIsoAsVnDate(from)} – ${formatIsoAsVnDate(to)}`;

/** An amount of a debit or credit column: `30.000.000`, and nothing on the side that holds none. */
export const formatBookAmount = (amount: number): string =>
  amount === 0 ? '' : formatVnNumber(amount, 0);

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * BYTES_PER_KB;

/** The size of a file as people read it: `1,2` and `mb`, or `482` and `kb`; never `0 kb`. */
export const toFileSize = (byteSize: number): { size: string; unit: 'kb' | 'mb' } =>
  byteSize >= BYTES_PER_MB
    ? { size: formatVnNumber(byteSize / BYTES_PER_MB, 1), unit: 'mb' }
    : { size: formatVnNumber(Math.max(1, Math.round(byteSize / BYTES_PER_KB)), 0), unit: 'kb' };
