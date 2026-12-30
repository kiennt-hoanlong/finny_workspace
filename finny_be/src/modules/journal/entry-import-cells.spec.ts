import { readAmount, readDay, readText, readTextAsTyped } from './entry-import-cells';

describe('readText', () => {
  it('reads an account typed as a number', () => {
    expect(readText(1121)).toBe('1121');
  });

  it('puts the accents of a Mac back on their letters and collapses spaces', () => {
    expect(readText('  Phiếu   chi '.normalize('NFD'))).toBe('Phiếu chi');
  });

  it('reads a day, a yes or no and an empty cell', () => {
    expect(readText(new Date('2025-07-05T00:00:00Z'))).toBe('05/07/2025');
    expect(readText(true)).toBe('true');
    expect(readText(null)).toBe('');
    expect(readText(undefined)).toBe('');
  });
});

describe('a text that Excel would take for a formula', () => {
  it('comes back from an error file without the apostrophe put before it there', () => {
    expect(readText("'- Trả nợ")).toBe('- Trả nợ');
    expect(readTextAsTyped("'-001")).toBe('-001');
    expect(readAmount("'-500")).toEqual({ text: '-500', value: null });
  });

  it('keeps an apostrophe that stands before anything else', () => {
    expect(readText("'s-Hertogenbosch")).toBe("'s-Hertogenbosch");
    expect(readText('- Trả nợ')).toBe('- Trả nợ');
  });
});

describe('a cell that shows an error', () => {
  it('reads as an empty one, which its row tells it apart from', () => {
    const cell = { error: '#N/A' };
    const nothing = { text: '', value: null };
    expect([readText(cell), readTextAsTyped(cell)]).toEqual(['', '']);
    expect([readDay(cell), readAmount(cell)]).toEqual([nothing, nothing]);
  });
});

describe('readTextAsTyped', () => {
  it('keeps the spaces inside a document number, and reads one typed as a number', () => {
    expect(readTextAsTyped(' PC  001 ')).toBe('PC  001');
    expect(readTextAsTyped(1001)).toBe('1001');
    expect(readTextAsTyped(null)).toBe('');
  });
});

describe('readDay', () => {
  it('reads a cell formatted as a day, its time left out', () => {
    expect(readDay(new Date('2025-07-05T14:30:00Z'))).toEqual({
      text: '05/07/2025',
      value: '2025-07-05',
    });
  });

  it('takes a cell formatted as a day for none when its number is past every calendar', () => {
    expect(readDay(new Date(Date.UTC(12_025, 6, 5))).value).toBeNull();
    expect(readDay(new Date(Number.NaN)).value).toBeNull();
  });

  it.each([
    ['05/07/2025', '2025-07-05'],
    ['5/7/2025', '2025-07-05'],
    ['29/02/2024', '2024-02-29'],
  ])('reads the text %s', (text, value) => {
    expect(readDay(text)).toEqual({ text, value });
  });

  it.each(['31/02/2025', '29/02/2025', '00/07/2025', '05/13/2025', '2025-07-05', '05/07/25', 'x'])(
    'takes %s for no day',
    (text) => {
      expect(readDay(text)).toEqual({ text, value: null });
    },
  );

  it('takes a bare number for no day', () => {
    expect(readDay(45_843)).toEqual({ text: '45843', value: null });
  });

  it('tells an empty cell from a wrong one', () => {
    expect(readDay(null)).toEqual({ text: '', value: null });
  });
});

describe('readAmount', () => {
  it.each([
    [20_000_000, '20000000'],
    [0, '0'],
    [1000.5, '1000.5'],
    [1000.123, '1000.123'],
    [0.1 + 0.2, '0.3'],
    // A formula: 8% of 15.425 dong, off by its noise.
    [15_425 * 0.08, '1234'],
    [1234.000_000_1, '1234'],
    [1_234_567_890_123_450, '1234567890123450'],
    [1e22, '10000000000000000000000'],
  ])('reads the number %s', (cell, value) => {
    expect(readAmount(cell).value).toBe(value);
  });

  it.each([
    ['20.000.000', '20000000'],
    ['20000000', '20000000'],
    ['0020', '20'],
    ['1.000,00', '1000'],
    ['1.000,50', '1000.5'],
    ['1.000,123', '1000.123'],
    ['500,00', '500'],
    ['0,500', '0.5'],
    ['1234567890123456', '1234567890123456'],
  ])('reads the text %s', (text, value) => {
    expect(readAmount(text)).toEqual({ text, value });
  });

  it.each(['-20.000', '20,000,000', '1000.5', '20.00', '20 000', '20.000 đ', 'abc', '1,', ',5'])(
    'takes %s for no amount',
    (text) => {
      expect(readAmount(text)).toEqual({ text, value: null });
    },
  );

  it.each(['500,000', '1,000', '20,500'])(
    'takes %s for no amount: it may be thousands, written the American way',
    (text) => {
      expect(readAmount(text)).toEqual({ text, value: null });
    },
  );

  it('takes a negative number for no amount, and shows it as Excel does', () => {
    expect(readAmount(-1000.5)).toEqual({ text: '-1.000,5', value: null });
  });

  it('takes a day and a yes or no for no amount', () => {
    expect(readAmount(new Date('2025-07-05T00:00:00Z')).value).toBeNull();
    expect(readAmount(true).value).toBeNull();
  });

  it('tells an empty cell from a wrong one', () => {
    expect(readAmount(null)).toEqual({ text: '', value: null });
  });
});
