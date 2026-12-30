import { rateCell } from './workbook-cells';

describe('the cell of a rate in the Excel files of FIN-13', () => {
  it.each([
    ['whole, without a decimal point after it', 25_480, '#,##0'],
    ['with the decimals it has', 25_480.333333, '#,##0.######'],
  ])('is %s', (_case, rate, format) => {
    expect(rateCell(rate)).toEqual({ value: rate, type: Number, format });
  });
});
