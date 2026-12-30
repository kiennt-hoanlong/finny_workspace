import { FOREIGN_AMOUNT_DECIMALS } from '@finny/shared';

import { formatVnDecimal, formatVnNumber } from '@mindra-ui';

import type { EEntrySide, ISidedAmount } from '@finny/shared';

/** A calendar day `yyyy-mm-dd` as the month the books name a period by: `01/2027`. */
export const formatMonth = (day: string): string => `${day.slice(5, 7)}/${day.slice(0, 4)}`;

/** The months two days fall in: "01/2027", or "01/2027 – 03/2027" when they differ. */
export const formatMonthRange = (fromDay: string, toDay: string): string => {
  const from = formatMonth(fromDay);
  const to = formatMonth(toDay);
  return from === to ? from : `${from} – ${to}`;
};

/** "153.000.000 Có". A balance of 0 is on neither side. */
export const formatBalance = (
  { amount, side }: ISidedAmount,
  sideLabels: Record<EEntrySide, string>,
): string =>
  amount === 0 ? formatVnNumber(0, 0) : `${formatVnNumber(amount, 0)} ${sideLabels[side]}`;

/** An amount in a foreign currency: "1.000,00". */
export const formatForeignAmount = (amount: string): string =>
  formatVnDecimal(amount, FOREIGN_AMOUNT_DECIMALS);

/** A rate to dong, with the decimals it needs, up to six: "25.400", "25.400,5". */
export const formatRate = (rate: string): string => formatVnDecimal(rate, 0);
