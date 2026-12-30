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
 * A dot always parts groups here: `30.00` is `30.000` with a digit just deleted. A number copied
 * from elsewhere goes through `parsePastedDecimal`.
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

/** The only number of a text. A space may part its groups (`30 000,00`); a tab parts two cells. */
const SINGLE_NUMBER =
  /^\D*?(\d{1,3}(?:[ \u00a0\u2009\u202f]\d{3})+(?:[.,]\d+)?|[.,]?\d(?:[\d.,]*\d)?)\D*$/;

const GROUP_LENGTH = 3;
/** What stands before the first mark of a number when that mark parts groups: `30` of `30.000`. */
const FIRST_GROUP = /^[1-9]\d{0,2}$/;

/**
 * Where the decimal mark is in a number written as here (`1.234,56`) or as in English (`1,234.56`),
 * -1 without one. It is the last mark, unless three digits follow and it can part groups.
 */
const findDecimalMark = (number: string, fractionDigits: number): number => {
  const at = Math.max(number.lastIndexOf('.'), number.lastIndexOf(','));
  if (at === -1 || number.length - at - 1 !== GROUP_LENGTH) return at;
  const [before, mark] = [number.slice(0, at), number.charAt(at)];
  if (before.includes(mark)) return -1;
  if (!FIRST_GROUP.test(before)) return at;
  // `25,400` alone is 25.4 in a field with as many decimals, 25400 in one that cannot hold them.
  return mark === ',' && fractionDigits >= GROUP_LENGTH ? at : -1;
};

/** Half up, on the digits themselves: a JavaScript number drops some of a long one. */
const roundDecimal = (whole: string, fraction: string, fractionDigits: number): string => {
  const kept = BigInt(whole + fraction.slice(0, fractionDigits).padEnd(fractionDigits, '0'));
  const isRoundedUp = Number(fraction.charAt(fractionDigits)) >= 5;
  const digits = String(isRoundedUp ? kept + 1n : kept).padStart(fractionDigits + 1, '0');
  const at = digits.length - fractionDigits;
  return `${digits.slice(0, at)}.${digits.slice(at)}`;
};

/**
 * A number copied from a workbook, a statement or a page as a decimal string, rounded to the
 * decimals of the field: `30.000.000,00`, `30000000.00` and `30,000,000.00` are all 30 million.
 * Null for a text that holds no number, or more than one.
 */
export const parsePastedDecimal = (
  text: string,
  { fractionDigits, allowNegative }: INumberFormatOptions,
): string | null => {
  const number = SINGLE_NUMBER.exec(text)?.[1]?.replace(/[^\d.,]/g, '');
  if (!number) return null;
  const at = findDecimalMark(number, fractionDigits);
  const whole = at === -1 ? number : number.slice(0, at);
  const fraction = at === -1 ? '' : number.slice(at + 1);
  const decimal = roundDecimal(whole.replace(/\D/g, ''), fraction, fractionDigits);
  return trimDecimal(allowNegative && NEGATIVE_START.test(text) ? `-${decimal}` : decimal);
};
