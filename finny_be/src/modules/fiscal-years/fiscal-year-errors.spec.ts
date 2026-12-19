import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { fiscalYearRefusal } from './fiscal-year-errors';

describe('fiscal year refusals', () => {
  it('a broken rule of bước 5 keeps its code and what its message quotes', () => {
    const error = fiscalYearRefusal.rule({
      code: EApiErrorCode.FiscalYearStartNotContiguous,
      mentions: ['2027-01-01', '2026'],
    });

    expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(error.code).toBe(EApiErrorCode.FiscalYearStartNotContiguous);
    expect(error.mentions).toEqual(['2027-01-01', '2026']);
  });

  it('4a and a year changed by someone else name the year', () => {
    expect(fiscalYearRefusal.hasData(2027).mentions).toEqual(['2027']);
    expect(
      fiscalYearRefusal.changed(['2027', 'Trần Thị B', 'ACCOUNTANT', '2026-12-01T03:00:00.000Z'])
        .mentions,
    ).toEqual(['2027', 'Trần Thị B', 'ACCOUNTANT', '2026-12-01T03:00:00.000Z']);
  });

  it('a file over 20 MB is a 413, the first period of someone else a 403', () => {
    expect(fiscalYearRefusal.fileTooLarge().getStatus()).toBe(HttpStatus.PAYLOAD_TOO_LARGE);
    expect(fiscalYearRefusal.fileTooLarge().code).toBe(EApiErrorCode.FiscalYearFileTooLarge);
    expect(
      fiscalYearRefusal
        .rule({ code: EApiErrorCode.FirstPeriodChiefAccountantOnly, mentions: [] })
        .getStatus(),
    ).toBe(HttpStatus.FORBIDDEN);
  });
});
