import { EPartnerSort, EPartnerSource, EPartnerStatus, ESortDirection } from '@finny/shared';

import { partnerGroupFixture } from '@/test-utils';

import {
  isPartnerListFiltered,
  PARTNER_FILTER_ALL,
  PARTNER_FILTERS_CLEARED,
  PARTNER_LIST_PAGE_SIZE,
  PARTNER_SOURCE_FILTERS,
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
  source: PARTNER_FILTER_ALL,
  internal: PARTNER_FILTER_ALL,
  group: null,
  createdFrom: null,
  createdTo: null,
  sort: EPartnerSort.Code,
  direction: ESortDirection.Asc,
};

const january: TPartnerListParams = {
  ...defaults,
  page: 3,
  createdFrom: '2027-01-01',
  createdTo: '2027-01-31',
};

describe('toPartnerListQuery', () => {
  it('asks for the first page of partners in use by default, and names no order', () => {
    expect(toPartnerListQuery(defaults)).toEqual({
      page: 1,
      limit: PARTNER_LIST_PAGE_SIZE,
      sort: undefined,
      direction: undefined,
      q: '',
      isCustomer: undefined,
      isSupplier: undefined,
      status: EPartnerStatus.Active,
      source: undefined,
      isInternal: undefined,
      groupId: undefined,
      createdFrom: undefined,
      createdTo: undefined,
    });
  });

  it('names the part of the order that is not the default one', () => {
    expect(toPartnerListQuery({ ...defaults, sort: EPartnerSort.Name })).toMatchObject({
      sort: EPartnerSort.Name,
      direction: undefined,
    });
    expect(toPartnerListQuery({ ...defaults, direction: ESortDirection.Desc })).toMatchObject({
      sort: undefined,
      direction: ESortDirection.Desc,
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

  it('narrows to a source, to the companies of the group or the others, and to a group', () => {
    expect(toPartnerListQuery({ ...defaults, source: EPartnerSource.QuickCreate }).source).toBe(
      EPartnerSource.QuickCreate,
    );
    expect(toPartnerListQuery({ ...defaults, internal: 'yes' }).isInternal).toBe(true);
    expect(toPartnerListQuery({ ...defaults, internal: 'no' }).isInternal).toBe(false);
    const { id } = partnerGroupFixture;
    expect(toPartnerListQuery({ ...defaults, group: id }).groupId).toBe(id);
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
  it('is the list query without its page and its order, as the export takes it', () => {
    const filter = toPartnerListFilter({ ...january, role: 'supplier', sort: EPartnerSort.Name });

    // `toEqual` takes a key left `undefined` for one that is absent; the API refuses these four.
    ['page', 'limit', 'sort', 'direction'].forEach((key) => {
      expect(filter).not.toHaveProperty(key);
    });
    expect(filter).toEqual({
      q: '',
      isCustomer: undefined,
      isSupplier: true,
      status: EPartnerStatus.Active,
      source: undefined,
      isInternal: undefined,
      groupId: undefined,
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

  it('leaves out both days of a range that runs backwards, and keeps one of a single day', () => {
    const backwards = { ...defaults, createdFrom: '2027-01-31', createdTo: '2027-01-01' };
    expect(toPartnerListFilter(backwards)).toEqual(toPartnerListFilter(defaults));
    const oneDay = { ...defaults, createdFrom: '2027-01-15', createdTo: '2027-01-15' };
    expect(toPartnerListFilter(oneDay)).toMatchObject({
      createdFrom: '2027-01-15',
      createdTo: '2027-01-15',
    });
  });
});

describe('the choices of "Nguồn tạo"', () => {
  it('offers every source a partner can have', () => {
    expect([...PARTNER_SOURCE_FILTERS].sort()).toEqual(
      [PARTNER_FILTER_ALL, ...Object.values(EPartnerSource)].sort(),
    );
  });
});

describe('PARTNER_FILTERS_CLEARED', () => {
  it('drops every parameter of the list but the words searched for and the order', () => {
    const kept = ['q', 'sort', 'direction'];
    const others = Object.keys(partnerListSearchParams).filter((key) => !kept.includes(key));
    expect(Object.keys(PARTNER_FILTERS_CLEARED).sort()).toEqual(others.sort());
  });
});

describe('the group in the URL', () => {
  it('is the id of a group, and nothing else', () => {
    const { group } = partnerListSearchParams;
    const { id } = partnerGroupFixture;

    expect(group.serialize(id)).toBe(id);
    expect([id, 'VPP', `${id}0`, ''].map((text) => group.parse(text))).toEqual([
      id,
      null,
      null,
      null,
    ]);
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

  it('is false for another page or another order: they hide no partner', () => {
    const view = { page: 2, sort: EPartnerSort.Name, direction: ESortDirection.Desc };
    expect(isPartnerListFiltered({ ...defaults, ...view })).toBe(false);
  });

  it.each<Partial<TPartnerListParams>>([
    { q: 'minh an' },
    { role: 'supplier' },
    { status: PARTNER_FILTER_ALL },
    { source: EPartnerSource.Excel },
    { internal: 'no' },
    { group: partnerGroupFixture.id },
  ])('is true once %o narrows the list', (narrowed) => {
    expect(isPartnerListFiltered({ ...defaults, ...narrowed })).toBe(true);
  });

  it('is true once either day of "Ngày tạo" is set', () => {
    expect(isPartnerListFiltered({ ...defaults, createdFrom: '2027-01-01' })).toBe(true);
    expect(isPartnerListFiltered({ ...defaults, createdTo: '2027-01-31' })).toBe(true);
  });
});
