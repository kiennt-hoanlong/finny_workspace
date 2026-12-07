import { formatIsoAsVnDate, maskVnDateText, parseVnDate } from './date-format';

describe('Vietnamese date format', () => {
  it('adds the slashes while typing dd/mm/yyyy', () => {
    expect(
      ['0', '041', '04122', '04122026', '04/12/2026', '0412202699'].map(maskVnDateText),
    ).toEqual(['0', '04/1', '04/12/2', '04/12/2026', '04/12/2026', '04/12/2026']);
  });

  it('turns a real date into ISO and rejects impossible ones', () => {
    expect(
      ['04/12/2026', '29/02/2028', '31/02/2026', '29/02/2026', '04/12'].map(parseVnDate),
    ).toEqual(['2026-12-04', '2028-02-29', null, null, null]);
  });

  it('prints an ISO date as dd/mm/yyyy', () => {
    expect(formatIsoAsVnDate('2026-12-04')).toBe('04/12/2026');
  });
});
