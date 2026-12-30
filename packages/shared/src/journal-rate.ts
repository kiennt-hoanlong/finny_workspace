/**
 * FIN-13, "Ngoại tệ và tỷ giá": the sums of a foreign-currency line. The form works them out while
 * it is filled and the server again when it saves, so they are written once. They count in whole
 * numbers (`bigint`): a JavaScript number does not hold every amount times every rate.
 */
import type { IBookRate } from './journal-entry-api';

/** Decimals of an amount in a foreign currency. */
export const FOREIGN_AMOUNT_DECIMALS = 2;
/** Decimals of a rate to dong. */
export const EXCHANGE_RATE_DECIMALS = 6;

const unitsOf = (decimals: number): bigint => 10n ** BigInt(decimals);

/** A decimal string counted in its last decimal: "1000.5" with two decimals is 100050. */
const toUnits = (text: string, decimals: number): bigint => {
  const [whole = '', fraction = ''] = text.split('.');
  return BigInt(`${whole}${fraction.slice(0, decimals).padEnd(decimals, '0')}`);
};

const fromUnits = (units: bigint, decimals: number): string => {
  const digits = units.toString().padStart(decimals + 1, '0');
  return `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
};

/** Of two numbers above 0: a half goes up. */
const divideHalfUp = (dividend: bigint, divisor: bigint): bigint =>
  (2n * dividend + divisor) / (2n * divisor);

/**
 * "Tỷ giá của dòng = số tiền Việt ÷ số nguyên tệ", with six decimals. `null` while either is
 * missing or 0: the box of the rate stays empty.
 */
export const computeLineRate = (foreignAmount: string | null, dong: number): string | null => {
  const foreign = foreignAmount === null ? 0n : toUnits(foreignAmount, FOREIGN_AMOUNT_DECIMALS);
  if (foreign <= 0n || dong <= 0) {
    return null;
  }
  const scale = unitsOf(FOREIGN_AMOUNT_DECIMALS + EXCHANGE_RATE_DECIMALS);
  return fromUnits(divideHalfUp(BigInt(dong) * scale, foreign), EXCHANGE_RATE_DECIMALS);
};

/** A foreign amount at the book rate of its fund source, to the dong. */
export const computeBookDong = (foreignAmount: string, bookRate: string): number =>
  Number(
    divideHalfUp(
      toUnits(foreignAmount, FOREIGN_AMOUNT_DECIMALS) * toUnits(bookRate, EXCHANGE_RATE_DECIMALS),
      unitsOf(FOREIGN_AMOUNT_DECIMALS + EXCHANGE_RATE_DECIMALS),
    ),
  );

/** UC 4.2, 5e: the line pays out more than the fund source holds in the currency. */
export const isOverForeignBalance = (
  foreignAmount: string,
  { foreignBalance }: Pick<IBookRate, 'foreignBalance'>,
): boolean =>
  toUnits(foreignAmount, FOREIGN_AMOUNT_DECIMALS) >
  toUnits(foreignBalance, FOREIGN_AMOUNT_DECIMALS);
