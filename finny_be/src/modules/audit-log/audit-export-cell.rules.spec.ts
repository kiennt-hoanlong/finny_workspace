import { EXCEL_CELL_MAX_CHARS } from '@finny/shared';
import { composeValueLines, fitCell, guardCellText } from './audit-export-cell.rules';

const noteOf = (left: number): string => `… còn ${left} dòng, xem trên Finny`;

describe('composeValueLines', () => {
  const nameOf = (key: string): string =>
    ({ name: 'Tên', creditDays: 'Số ngày được nợ' })[key] ?? key;

  it('writes one line a field, as "name: value" (UC-04 step 4)', () => {
    expect(composeValueLines({ name: 'Minh An', creditDays: 30 }, nameOf)).toEqual([
      'Tên: Minh An',
      'Số ngày được nợ: 30',
    ]);
  });

  it('gives no line for a line without values', () => {
    expect(composeValueLines(null, nameOf)).toEqual([]);
  });

  it('leaves the value of an empty field blank', () => {
    expect(composeValueLines({ name: null }, nameOf)).toEqual(['Tên: ']);
  });

  it('joins a list of plain values on one line', () => {
    expect(composeValueLines({ roles: ['Kế toán', 'Quản lý'] }, nameOf)).toEqual([
      'roles: Kế toán, Quản lý',
    ]);
  });

  it('writes each detail line of a record on a line of its own, numbered from 1', () => {
    const lines = composeValueLines(
      {
        lines: [
          { account: '111', debit: 100 },
          { account: '331', credit: 100 },
        ],
      },
      nameOf,
    );
    expect(lines).toEqual([
      'lines 1: account: 111; debit: 100',
      'lines 2: account: 331; credit: 100',
    ]);
  });

  it('says yes or no for a flag', () => {
    expect(composeValueLines({ isActive: true, isLocked: false }, nameOf)).toEqual([
      'isActive: Có',
      'isLocked: Không',
    ]);
  });
});

describe('fitCell', () => {
  it('keeps every line of a content that fits', () => {
    expect(fitCell(['a: 1', 'b: 2'])).toBe('a: 1\nb: 2');
  });

  it('keeps a content of exactly the most a cell holds', () => {
    const line = 'x'.repeat(EXCEL_CELL_MAX_CHARS);
    expect(fitCell([line])).toBe(line);
  });

  it('cuts after the last line that fits and says how many are left (the 400-line example)', () => {
    // 400 lines of 100 characters: 320 of them and the note fit, 321 do not.
    const width = 101;
    const lines = Array.from({ length: 400 }, (_, index) => `${index}`.padEnd(width, 'x'));
    const cell = fitCell(lines);
    const kept = cell.split('\n');
    expect(cell.length).toBeLessThanOrEqual(EXCEL_CELL_MAX_CHARS);
    expect(kept.at(-1)).toBe(noteOf(400 - (kept.length - 1)));
    expect(kept.slice(0, -1)).toEqual(lines.slice(0, kept.length - 1));
    // One more line would not fit with the note.
    const oneMore = [...lines.slice(0, kept.length), noteOf(400 - kept.length)].join('\n');
    expect(oneMore.length).toBeGreaterThan(EXCEL_CELL_MAX_CHARS);
  });

  it('cuts a content one character too long', () => {
    const first = 'a'.repeat(EXCEL_CELL_MAX_CHARS - 10);
    const cell = fitCell([first, 'b'.repeat(10)]);
    expect(cell.length).toBeLessThanOrEqual(EXCEL_CELL_MAX_CHARS);
    expect(cell.endsWith(noteOf(2)) || cell.endsWith(noteOf(1))).toBe(true);
  });

  it('holds only the note when the first line alone is too long', () => {
    expect(fitCell(['a'.repeat(EXCEL_CELL_MAX_CHARS + 1), 'b: 2'])).toBe(noteOf(2));
  });
});

describe('guardCellText', () => {
  it.each(['=HYPERLINK("x")', '+1', '-1', '@SUM(A1)'])('keeps Excel from running %s', (text) => {
    expect(guardCellText(text)).toBe(`'${text}`);
  });

  it('leaves ordinary text, markup and emoji as they are', () => {
    expect(guardCellText('<b>Minh An</b> 😀\nđường 2')).toBe('<b>Minh An</b> 😀\nđường 2');
  });

  it('drops the control characters a workbook cannot hold', () => {
    expect(guardCellText('a\u0000b\u0008c\u001fd\te')).toBe('abcd\te');
  });

  it('gives nothing for nothing', () => {
    expect(guardCellText(null)).toBe('');
  });
});
