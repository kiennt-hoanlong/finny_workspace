import { ELockStatus } from '@finny/shared';

import { FISCAL_YEAR_STATUS_ALL, toFiscalYearFilter } from './search-params';

describe('toFiscalYearFilter', () => {
  it('leaves "Tất cả" out of the request', () => {
    expect(toFiscalYearFilter({ status: FISCAL_YEAR_STATUS_ALL, year: null })).toEqual({});
  });

  it('asks for the years of one status', () => {
    expect(toFiscalYearFilter({ status: ELockStatus.Locked, year: 'y-1' })).toEqual({
      status: ELockStatus.Locked,
    });
  });
});
