import { FOREIGN_AMOUNT_DECIMALS } from '@finny/shared';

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

/** Between two digits followed by whole groups of three. */
const GROUP_START = /\B(?=(\d{3})+$)/g;

/**
 * A decimal string of the server as the books write a number, with no zero at its end past the
 * `fewest` decimals. Worked on as text: a JavaScript number does not hold every digit of a rate.
 */
const formatDecimal = (text: string, fewest: number): string => {
  const [whole = '', fraction = ''] = text.split('.');
  const decimals = fraction.replace(/0+$/, '').padEnd(fewest, '0');
  const grouped = whole.replace(GROUP_START, '.');
  return decimals ? `${grouped},${decimals}` : grouped;
};

/** An amount in a foreign currency: "1.000,00". */
export const formatForeignAmount = (amount: string): string =>
  formatDecimal(amount, FOREIGN_AMOUNT_DECIMALS);

/** A rate to dong, with the decimals it needs, up to six: "25.400", "25.400,5". */
export const formatRate = (rate: string): string => formatDecimal(rate, 0);
