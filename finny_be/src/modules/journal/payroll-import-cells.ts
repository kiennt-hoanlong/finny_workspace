import { types } from 'node:util';
import { JOURNAL_AMOUNT_MAX, TPayrollErrorCell } from '@finny/shared';
import { isBrokenCell, TWorkbookCell } from '../../storage/workbook-reader';

/** What a cell of an Excel sheet holds once read; `undefined` past the end of its row. */
export type TSheetCell = TWorkbookCell | undefined;

/** Excel on a Mac may save accents apart from their letter; two spaces look like one. */
export const tidyText = (text: string): string => text.normalize('NFC').replace(/\s+/g, ' ').trim();

/** "07/2025" of `2025-07`, or of any day of that month. */
export const formatSalaryMonth = (month: string): string =>
  `${month.slice(5, 7)}/${month.slice(0, 4)}`;

/**
 * The cell as text, one in error as what Excel shows in it, "#N/A". Excel turns "07/2025" into the
 * first day of the month, which reads as the month again. Not by `instanceof`: Jest has a `Date` of
 * its own, and this one may come from outside it.
 */
export const readText = (cell: TSheetCell): string => {
  if (cell === null || cell === undefined) return '';
  if (isBrokenCell(cell)) return tidyText(cell.error);
  if (!types.isDate(cell)) return tidyText(String(cell));
  return Number.isNaN(cell.getTime()) ? '' : formatSalaryMonth(cell.toISOString());
};

/** The cell as JSON takes it, and as a file written from it shows it again. */
export const toPlainCell = (cell: TSheetCell): TPayrollErrorCell =>
  types.isDate(cell) || isBrokenCell(cell) ? readText(cell) : (cell ?? null);

const MONTH_TEXT = /^(0?[1-9]|1[0-2])\/(\d{4})$/;

/** `YYYY-MM` of a month written mm/yyyy, `null` for anything else. */
export const readMonth = (cell: TSheetCell): string | null => {
  const [, month, year] = MONTH_TEXT.exec(readText(cell)) ?? [];
  return month === undefined || year === undefined ? null : `${year}-${month.padStart(2, '0')}`;
};

/** Whole dong that are not negative, or `null` with what is wrong. */
export type TAmountReading =
  | { dong: number }
  /** `digitCount`: only of an amount that would do, had it not that many digits. */
  | { dong: null; digitCount: number | null };

/** A formula such as `=C2*8%` may leave this much of a dong behind. */
const FLOAT_NOISE = 1e-6;

/**
 * "20.000.000", "20000000", "20.000.000,00": dots by threes, and nothing after the comma. "500,000"
 * is no amount: who writes it means half a million, the American way, not 500.
 */
const AMOUNT_TEXT = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,0{1,2})?$/;

const toDong = (cell: TSheetCell): bigint | null => {
  if (typeof cell === 'number') {
    const dong = Math.round(cell);
    // False for a number past any count too: Infinity is NaN away from itself.
    return Math.abs(cell - dong) < FLOAT_NOISE && dong >= 0 ? BigInt(dong) : null;
  }
  // Not 0, also when Excel shows nothing: a formula nobody has worked out.
  if (isBrokenCell(cell)) return null;
  const text = readText(cell);
  if (text === '') return 0n;
  const [, whole] = (typeof cell === 'string' ? AMOUNT_TEXT.exec(text) : null) ?? [];
  return whole === undefined ? null : BigInt(whole.replaceAll('.', ''));
};

/** An empty cell is 0. */
export const readAmount = (cell: TSheetCell): TAmountReading => {
  const dong = toDong(cell);
  return dong !== null && dong <= JOURNAL_AMOUNT_MAX
    ? { dong: Number(dong) }
    : { dong: null, digitCount: dong?.toString().length ?? null };
};
