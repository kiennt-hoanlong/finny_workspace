import { formatVnNumber } from '@mindra-ui';

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * BYTES_PER_KB;

/** The size of a file as people read it: `1,2` and `mb`, or `482` and `kb`; never `0 kb`. */
export const toFileSize = (byteSize: number): { size: string; unit: 'kb' | 'mb' } =>
  byteSize >= BYTES_PER_MB
    ? { size: formatVnNumber(byteSize / BYTES_PER_MB, 1), unit: 'mb' }
    : { size: formatVnNumber(Math.max(1, Math.round(byteSize / BYTES_PER_KB)), 0), unit: 'kb' };
