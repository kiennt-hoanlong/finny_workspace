import { Cell } from 'write-excel-file/node';
import { toDateColumn } from '../../database/date-column';

/** The cells of every Excel file of FIN-13: amounts are numbers, days are dates, the rest is text. */
export const DONG_FORMAT = '#,##0';
export const FOREIGN_FORMAT = '#,##0.00';
export const DAY_FORMAT = 'dd/mm/yyyy';

/**
 * A text cell, whatever it reads like. The type is what keeps "=1+1" or "+84…" from being taken
 * for a formula: every text someone typed goes through here, never as a bare value.
 */
export const textCell = (value: string): Cell => ({ value, type: String, format: '@' });

/** What Excel, or a program that reads the file, may take for the start of a formula. */
const FORMULA_START = /^[=+\-@]/;

/**
 * Text someone typed, in a file that goes on to another program (FIN-02 QT-89 p): such a program
 * does not see the type of the cell, so what looks like a formula also gets a leading apostrophe.
 */
export const typedTextCell = (value: string): Cell =>
  textCell(FORMULA_START.test(value) ? `'${value}` : value);

export const headerCell = (value: string): Cell => ({ value, type: String, fontWeight: 'bold' });

export const dayCell = (day: string): Cell => ({
  value: toDateColumn(day),
  type: Date,
  format: DAY_FORMAT,
});

export const numberCell = (value: number, format: string): Cell => ({
  value,
  type: Number,
  format,
});

/** A rate to dong, with the decimals it has: Excel would leave the point of none on "25.480". */
export const rateCell = (rate: number): Cell =>
  numberCell(rate, Number.isInteger(rate) ? DONG_FORMAT : '#,##0.######');
