import { EAccountType, ECatalogStatus, ECatalogStatusFilter } from '@finny/shared';

import { composeAccountQueryString, toAccountFilter } from './search-params';

describe('toAccountFilter (UC 4.1 bước 3, 4)', () => {
  it('leaves out every filter set to all, and keeps active accounts by default', () => {
    expect(
      toAccountFilter({
        q: '  ',
        type: 'all',
        status: ECatalogStatus.Active,
        isPostable: 'all',
        postingLocked: 'all',
        ownOnly: false,
        account: null,
      }),
    ).toEqual({ status: ECatalogStatus.Active });
  });

  it('H26: "Tất cả" of the status is sent: without a status the API answers active accounts', () => {
    expect(
      toAccountFilter({
        q: '',
        type: 'all',
        status: ECatalogStatusFilter.All,
        isPostable: 'all',
        postingLocked: 'all',
        ownOnly: false,
        account: null,
      }),
    ).toEqual({ status: 'ALL' });
  });

  it('turns the choices into the filter of the API', () => {
    expect(
      toAccountFilter({
        q: 'chi phi',
        type: EAccountType.Expense,
        status: ECatalogStatus.Inactive,
        isPostable: 'no',
        postingLocked: 'yes',
        ownOnly: true,
        account: 'a-1',
      }),
    ).toEqual({
      q: 'chi phi',
      type: EAccountType.Expense,
      status: ECatalogStatus.Inactive,
      isPostable: false,
      postingLocked: true,
      ownOnly: true,
    });
  });
});

describe('composeAccountQueryString', () => {
  it('writes the filter as a query string, nothing when empty', () => {
    expect(composeAccountQueryString({})).toBe('');
    expect(composeAccountQueryString({ q: '64', isPostable: false })).toBe(
      '?q=64&isPostable=false',
    );
  });
});
