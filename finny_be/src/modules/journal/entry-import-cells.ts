import { types } from 'node:util';
import { formatDay } from '../../common/rules/calendar';
import { isBrokenCell, TWorkbookCell } from '../../storage/workbook-reader';

/** A cell of a day or of an amount. */
export interface IReadCell {
  /** As the user sees it in Excel; empty for an empty cell. */
  text: string;
  /**
   * A day as `YYYY-MM-DD`; an amount as its plain decimals, "1000.5". `null` for an empty cell, and
   * for one that holds anything else.
   */
  value: string | null;
}

/** Excel on a Mac may save accents apart from their letter; two spaces look like one. */
export const tidyText = (text: string): string => text.normalize('NFC').replace(/\s+/g, ' ').trim();

/**
 * "Tải tệp lỗi" puts an apostrophe before a text that Excel would take for a formula, "- Trả nợ",
 * and it stays in the cell: the file corrected gives the text back. One typed in Excel is no part
 * of its cell.
 */
const withoutGuard = (text: string): string => text.replace(/^'(?=[=+\-@])/, '');

const DAY_LENGTH = 'YYYY-MM-DD'.length;

/**
 * The day of a cell formatted as one; `null` for any other, and for a number no calendar goes to.
 * Not by `instanceof`: Jest has a `Date` of its own, and this one comes from outside it.
 */
const dayOf = (cell: TWorkbookCell | undefined): string | null => {
  if (!types.isDate(cell) || Number.isNaN(cell.getTime())) return null;
  const [day = ''] = cell.toISOString().split('T');
  // Past the year 9999 there are more digits.
  return day.length === DAY_LENGTH ? day : null;
};

/**
 * The cell as text: the number of an account may be typed as a number, and stays one of digits. A
 * broken cell reads as an empty one, here and below: `IEntryImportRow.brokenCells` tells them apart.
 */
export const readText = (cell: TWorkbookCell | undefined): string => {
  if (cell === null || cell === undefined || isBrokenCell(cell)) return '';
  const day = dayOf(cell);
  return tidyText(day === null ? withoutGuard(String(cell)) : formatDay(day));
};

/** As typed, but for the spaces around it: the number of a document is kept as MISA has it. */
export const readTextAsTyped = (cell: TWorkbookCell | undefined): string =>
  typeof cell === 'string' ? withoutGuard(cell.normalize('NFC').trim()) : readText(cell);

const DAY_TEXT = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

/** dd/mm/yyyy, a day the calendar has: 31/02 is none. */
const parseDay = (text: string): string | null => {
  const [, day, month, year] = DAY_TEXT.exec(text) ?? [];
  if (day === undefined || month === undefined || year === undefined) return null;
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  // An invalid date throws in `toISOString`; one past the end of its month moves to the next.
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : null;
};

/**
 * A cell formatted as a day, or text written dd/mm/yyyy. A bare number is no day: Excel counts days
 * from 1900, and what the user sees in the cell is that count.
 */
export const readDay = (cell: TWorkbookCell | undefined): IReadCell => {
  const text = readText(cell);
  return { text, value: dayOf(cell) ?? parseDay(text) };
};

/** Excel keeps this many digits of a number: what a formula leaves past them is noise. */
const EXCEL_DIGITS = 15;
/** A formula such as `=C2*8%` may leave this much. */
const FLOAT_NOISE = 1e-6;

const toDecimals = (value: number): string | null => {
  if (!Number.isFinite(value)) return null;
  const kept = Number(value.toPrecision(EXCEL_DIGITS));
  const cents = Number(kept.toFixed(2));
  const clean = Math.abs(kept - cents) < FLOAT_NOISE ? cents : kept;
  if (clean < 0) return null;
  // Past 21 digits a number is written with an exponent; its `BigInt` never is.
  return Number.isInteger(clean) ? BigInt(clean).toString() : String(clean);
};

/**
 * "20.000.000", "20000000", "1.000,50": dots by threes, a comma before the decimals. "500,000" is
 * no amount: who writes it means half a million, the American way, and it would be read as 500.
 */
const AMOUNT_TEXT = /^(?![1-9]\d{0,2},\d{3}$)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/;

const parseAmount = (text: string): string | null => {
  const [, whole, decimals = ''] = AMOUNT_TEXT.exec(text) ?? [];
  if (whole === undefined) return null;
  const digits = BigInt(whole.replaceAll('.', '')).toString();
  const kept = decimals.replace(/0+$/, '');
  return kept === '' ? digits : `${digits}.${kept}`;
};

const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 20 });

/** An amount that is not negative, with every digit of it. Text is read the way Viet Nam writes it. */
export const readAmount = (cell: TWorkbookCell | undefined): IReadCell => {
  if (typeof cell === 'number') {
    return { text: numberFormat.format(cell), value: toDecimals(cell) };
  }
  const text = readText(cell);
  return { text, value: typeof cell === 'string' ? parseAmount(text) : null };
};
