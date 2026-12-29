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
  value: number,
  fractionDigits: number,
  minFractionDigits = fractionDigits,
): string =>
  new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: minFractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);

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

/** Number typed in vi-VN format, or null when the field holds no number. */
export const parseVnNumber = (text: string, options: INumberFormatOptions): number | null => {
  const normalized = sanitizeNumberText(text, options).replaceAll('.', '').replace(',', '.');
  if (!/\d/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
};
