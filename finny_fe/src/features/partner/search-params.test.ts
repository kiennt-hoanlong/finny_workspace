import { EPartnerStatus } from '@finny/shared';

import {
  isPartnerListFiltered,
  PARTNER_FILTER_ALL,
  PARTNER_LIST_PAGE_SIZE,
  toPartnerListQuery,
} from './search-params';

import type { TPartnerListParams } from './search-params';

const defaults: TPartnerListParams = {
  q: '',
  page: 1,
  role: PARTNER_FILTER_ALL,
  status: EPartnerStatus.Active,
};

describe('toPartnerListQuery', () => {
  it('asks for the first page of partners in use by default', () => {
    expect(toPartnerListQuery(defaults)).toEqual({
      page: 1,
      limit: PARTNER_LIST_PAGE_SIZE,
      q: '',
      isCustomer: undefined,
      isSupplier: undefined,
      status: EPartnerStatus.Active,
    });
  });

  it('turns the role filter into the matching flag only', () => {
    expect(toPartnerListQuery({ ...defaults, role: 'customer' })).toMatchObject({
      isCustomer: true,
      isSupplier: undefined,
    });
    expect(toPartnerListQuery({ ...defaults, role: 'supplier' })).toMatchObject({
      isCustomer: undefined,
      isSupplier: true,
    });
  });

  it('leaves the status out when every status is asked for', () => {
    expect(toPartnerListQuery({ ...defaults, status: PARTNER_FILTER_ALL }).status).toBeUndefined();
    expect(toPartnerListQuery({ ...defaults, status: EPartnerStatus.Merged }).status).toBe(
      EPartnerStatus.Merged,
    );
  });
});

describe('isPartnerListFiltered', () => {
  it('is false for the default view, whitespace search included', () => {
    expect(isPartnerListFiltered(defaults)).toBe(false);
    expect(isPartnerListFiltered({ ...defaults, q: '  ' })).toBe(false);
  });

  it('is true once the search, the role or the status narrows the list', () => {
    expect(isPartnerListFiltered({ ...defaults, q: 'minh an' })).toBe(true);
    expect(isPartnerListFiltered({ ...defaults, role: 'supplier' })).toBe(true);
    expect(isPartnerListFiltered({ ...defaults, status: PARTNER_FILTER_ALL })).toBe(true);
  });
});
