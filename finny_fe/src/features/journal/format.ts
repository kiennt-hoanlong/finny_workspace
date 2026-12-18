import { formatVnNumber } from '@mindra-ui';

import type { EEntrySide, ISidedAmount } from '@finny/shared';

/** A calendar day `yyyy-mm-dd` as the month the books name a period by: `01/2027`. */
export const formatMonth = (day: string): string => `${day.slice(5, 7)}/${day.slice(0, 4)}`;

/** "153.000.000 Có". A balance of 0 is on neither side. */
export const formatBalance = (
  { amount, side }: ISidedAmount,
  sideLabels: Record<EEntrySide, string>,
): string =>
  amount === 0 ? formatVnNumber(0, 0) : `${formatVnNumber(amount, 0)} ${sideLabels[side]}`;
