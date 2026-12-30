import { countOf, formatImportMonths, formatRowNos } from './format';

describe('formatImportMonths', () => {
  it('names one month, or the first and the last', () => {
    expect(formatImportMonths({ fromMonth: '2025-07', toMonth: '2025-07' })).toBe('07/2025');
    expect(formatImportMonths({ fromMonth: '2025-11', toMonth: '2026-02' })).toBe(
      '11/2025 – 02/2026',
    );
  });

  it('says nothing of a file without a month to catch up on', () => {
    expect(formatImportMonths({ fromMonth: null, toMonth: null })).toBe('');
  });
});

describe('formatRowNos', () => {
  it.each([
    { rowNos: [4], text: '4' },
    { rowNos: [2, 3], text: '2–3' },
    { rowNos: [2, 3, 4, 7, 9, 10], text: '2–4, 7, 9–10' },
    { rowNos: [], text: '' },
  ])('writes $rowNos as "$text"', ({ rowNos, text }) => {
    expect(formatRowNos(rowNos)).toBe(text);
  });
});

describe('countOf', () => {
  it('gives the count that picks the form and the figure that is shown', () => {
    expect(countOf(1_250)).toEqual({ count: 1_250, total: '1.250' });
  });
});
