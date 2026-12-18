import { formatVnNumber } from '@mindra-ui';

import type { EEntrySide, ISidedAmount } from '@finny/shared';

/** "153.000.000 Có". A balance of 0 is on neither side. */
export const formatBalance = (
  { amount, side }: ISidedAmount,
  sideLabels: Record<EEntrySide, string>,
): string =>
  amount === 0 ? formatVnNumber(0, 0) : `${formatVnNumber(amount, 0)} ${sideLabels[side]}`;
