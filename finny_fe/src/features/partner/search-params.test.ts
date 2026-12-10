import { EPartnerStatus } from '@finny/shared';

import {
  isPartnerListFiltered,
  PARTNER_FILTER_ALL,
  PARTNER_LIST_PAGE_SIZE,
  partnerListSearchParams,
  toPartnerDay,
  toPartnerListFilter,
  toPartnerListQuery,
} from './search-params';

import type { TPartnerListParams } from './search-params';

const defaults: TPartnerListParams = {
  q: '',
  page: 1,
  role: PARTNER_FILTER_ALL,
  status: EPartnerStatus.Active,
  createdFrom: null,
  createdTo: null,
};

const january: TPartnerListParams = {
  ...defaults,
  page: 3,
  createdFrom: '2027-01-01',
  createdTo: '2027-01-31',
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
      createdFrom: undefined,
      createdTo: undefined,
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

  it('asks for the partners created between the two days of "Ngày tạo", on the page', () => {
    expect(toPartnerListQuery(january)).toMatchObject({
      page: 3,
      limit: PARTNER_LIST_PAGE_SIZE,
      createdFrom: '2027-01-01',
      createdTo: '2027-01-31',
    });
  });
});

describe('toPartnerListFilter', () => {
  it('is the list query without its page, as the export takes it', () => {
    const filter = toPartnerListFilter({ ...january, role: 'supplier' });

    expect(filter).not.toHaveProperty('page');
    expect(filter).not.toHaveProperty('limit');
    expect(filter).toEqual({
      q: '',
      isCustomer: undefined,
      isSupplier: true,
      status: EPartnerStatus.Active,
      createdFrom: '2027-01-01',
      createdTo: '2027-01-31',
    });
  });

  it('sends one end of "Ngày tạo" alone', () => {
    expect(toPartnerListFilter({ ...defaults, createdTo: '2027-01-31' })).toMatchObject({
      createdFrom: undefined,
      createdTo: '2027-01-31',
    });
  });
});

describe('the days of "Ngày tạo" in the URL', () => {
  it('keeps a day that exists, written yyyy-mm-dd', () => {
    expect(toPartnerDay('2027-01-31')).toBe('2027-01-31');
    expect(toPartnerDay('2028-02-29')).toBe('2028-02-29');
    expect(partnerListSearchParams.createdFrom.parse('2027-01-01')).toBe('2027-01-01');
  });

  it.each(['2027-02-30', '2027-02-29', '31/01/2027', '2027-1-31', 'x', ''])(
    'drops %j instead of sending it',
    (text) => {
      expect(toPartnerDay(text)).toBeNull();
      expect(partnerListSearchParams.createdTo.parse(text)).toBeNull();
    },
  );

  it('writes the day as it is', () => {
    expect(partnerListSearchParams.createdFrom.serialize('2027-01-01')).toBe('2027-01-01');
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

  it('is true once either day of "Ngày tạo" is set', () => {
    expect(isPartnerListFiltered({ ...defaults, createdFrom: '2027-01-01' })).toBe(true);
    expect(isPartnerListFiltered({ ...defaults, createdTo: '2027-01-31' })).toBe(true);
  });
});
