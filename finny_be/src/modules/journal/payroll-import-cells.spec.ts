import { JOURNAL_AMOUNT_MAX } from '@finny/shared';
import {
  formatSalaryMonth,
  readAmount,
  readMonth,
  readText,
  toPlainCell,
} from './payroll-import-cells';

/** What Excel makes of "07/2025" typed in a cell. */
const JULY = new Date('2025-07-01T00:00:00Z');

describe('the cells of a payroll file', () => {
  it.each([
    ['  Mã   nhân viên ', 'Mã nhân viên'],
    ['Lương'.normalize('NFD'), 'Lương'],
    [6421, '6421'],
    [true, 'true'],
    [JULY, '07/2025'],
    [new Date(Number.NaN), ''],
    [null, ''],
    [undefined, ''],
    [{ error: '#N/A' }, '#N/A'],
    [{ error: '' }, ''],
  ])('reads %p as the text %p', (cell, text) => {
    expect(readText(cell)).toBe(text);
  });

  it.each([
    ['07/2025', '2025-07'],
    ['7/2025', '2025-07'],
    [' 12/2026 ', '2026-12'],
    [JULY, '2025-07'],
    ['2025-07', null],
    ['13/2025', null],
    ['00/2025', null],
    ['T7/2025', null],
    ['07/25', null],
    [45_839, null],
    [null, null],
    [{ error: '#N/A' }, null],
  ])('reads %p as the month %p', (cell, month) => {
    expect(readMonth(cell)).toBe(month);
  });

  it('writes a month as the file does', () => {
    expect(formatSalaryMonth('2025-07')).toBe('07/2025');
    expect(formatSalaryMonth('2025-07-31')).toBe('07/2025');
  });

  it.each([
    [2_000_000, 2_000_000],
    [1_600_000.0000000002, 1_600_000],
    ['2000000', 2_000_000],
    ['2.000.000', 2_000_000],
    ['2.000.000,00', 2_000_000],
    ['2000000,0', 2_000_000],
    [0, 0],
    [null, 0],
    [' ', 0],
    [JOURNAL_AMOUNT_MAX, JOURNAL_AMOUNT_MAX],
  ])('takes %p as %p dong', (cell, dong) => {
    expect(readAmount(cell)).toEqual({ dong });
  });

  it.each([
    [-1],
    [0.5],
    ['-1'],
    ['0,5'],
    ['500,000'],
    ['2,000,000.00'],
    ['2.00'],
    ['2 000 000'],
    ['x'],
    [true],
    [JULY],
    [Number.POSITIVE_INFINITY],
    // Not 0, as an empty cell is.
    [{ error: '#N/A' }],
    [{ error: '' }],
  ])('takes %p as no amount', (cell) => {
    expect(readAmount(cell)).toEqual({ dong: null, digitCount: null });
  });

  it.each([
    [JOURNAL_AMOUNT_MAX + 1, 16],
    ['1.000.000.000.000.000', 16],
    ['12345678901234567890', 20],
  ])('says that %p has %p digits, more than an amount takes', (cell, digitCount) => {
    expect(readAmount(cell)).toEqual({ dong: null, digitCount });
  });

  it.each([
    [JULY, '07/2025'],
    ['  NV012', '  NV012'],
    [20_000_000, 20_000_000],
    [false, false],
    [null, null],
    [undefined, null],
    [{ error: '#N/A' }, '#N/A'],
  ])('sends %p back as %p, for the file of the rows left out', (cell, plain) => {
    expect(toPlainCell(cell)).toBe(plain);
  });
});
