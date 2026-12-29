export interface INumberFormatOptions {
  /** Digits after the decimal comma; 0 for whole amounts (VND). */
  fractionDigits: number;
  allowNegative: boolean;
}

/**
 * `1250000` → `1.250.000`; `1250.5` with 2 digits → `1.250,50` (vi-VN). `minFractionDigits` lets a
 * number with fewer decimals show fewer.
 */
export const formatVnNumber = (
  value: number | bigint,
  fractionDigits: number,
  minFractionDigits = fractionDigits,
): string =>
  new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: minFractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);

/** Between two digits followed by whole groups of three. */
const GROUP_START = /\B(?=(\d{3})+$)/g;

/**
 * A decimal string as `formatVnNumber` writes a number, with no zero at its end past the `fewest`
 * decimals: `1250.5` → `1.250,50` with 2. Worked on as text: past 2^53 a JavaScript number drops
 * digits.
 */
export const formatVnDecimal = (decimal: string, fewest: number): string => {
  const [whole = '', fraction = ''] = decimal.split('.');
  const decimals = fraction.replace(/0+$/, '').padEnd(fewest, '0');
  const grouped = whole.replace(GROUP_START, '.');
  return decimals ? `${grouped},${decimals}` : grouped;
};

/** A leading minus, "-" or the "\u2212" a paste may hold, or the parenthesis accountants write. */
const NEGATIVE_START = /^\s*[-\u2212(]/;

/**
 * Keeps only what can be part of a vi-VN number while the user types: digits, group dots,
 * one decimal comma (when decimals are allowed) and a leading minus (when allowed; `(5)` reads as `-5`).
 */
export const sanitizeNumberText = (
  text: string,
  { fractionDigits, allowNegative }: INumberFormatOptions,
): string => {
  const sign = allowNegative && NEGATIVE_START.test(text) ? '-' : '';
  const body = text.replace(/[^\d.,]/g, '');
  if (fractionDigits === 0) return sign + body.replaceAll(',', '');
  const [integer = '', ...decimalParts] = body.split(',');
  if (decimalParts.length === 0) return sign + integer;
  const decimals = decimalParts.join('').replaceAll('.', '').slice(0, fractionDigits);
  return `${sign}${integer},${decimals}`;
};

/** A decimal string without the zeros that say nothing: `0100.50` → `100.5`. */
export const trimDecimal = (decimal: string): string => {
  const [whole = '', fraction = ''] = decimal.split('.');
  const integer = whole.replace(/^(-?)0+/, '$1').replace(/^-?$/, '$&0');
  const decimals = fraction.replace(/0+$/, '');
  return decimals ? `${integer}.${decimals}` : integer;
};

/** A number typed in vi-VN format as a decimal string, or null when the field holds no number. */
export const parseVnDecimal = (text: string, options: INumberFormatOptions): string | null => {
  const decimal = sanitizeNumberText(text, options).replaceAll('.', '').replace(',', '.');
  return /\d/.test(decimal) ? trimDecimal(decimal) : null;
};
