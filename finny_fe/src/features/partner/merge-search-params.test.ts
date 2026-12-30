import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { createLoader } from 'nuqs';

import {
  isPartnerMergeSuggestionListFiltered,
  partnerMergeSuggestionListSearchParams,
  toPartnerMergeSuggestionListQuery,
} from './merge-search-params';
import { PARTNER_FILTER_ALL } from './search-params';

import type { TPartnerMergeSuggestionStatusFilter } from './merge-search-params';

const readUrl = createLoader(partnerMergeSuggestionListSearchParams);

describe('partnerMergeSuggestionListSearchParams', () => {
  it('opens on the first page of the suggestions waiting', () => {
    expect(readUrl('')).toEqual({
      q: '',
      status: EPartnerMergeSuggestionStatus.Pending,
      page: 1,
    });
  });

  it('reads a search, a status and a page from the URL', () => {
    expect(readUrl('?q=minh+an&status=REJECTED&page=2')).toEqual({
      q: 'minh an',
      status: EPartnerMergeSuggestionStatus.Rejected,
      page: 2,
    });
    expect(readUrl('?status=all').status).toBe(PARTNER_FILTER_ALL);
  });

  it('falls back to its defaults for a status or a page edited into nonsense', () => {
    expect(readUrl('?status=DRAFT&page=two')).toEqual({
      q: '',
      status: EPartnerMergeSuggestionStatus.Pending,
      page: 1,
    });
  });
});

describe('toPartnerMergeSuggestionListQuery', () => {
  it('asks for the suggestions waiting, 50 to a page', () => {
    expect(
      toPartnerMergeSuggestionListQuery({
        q: '',
        page: 1,
        status: EPartnerMergeSuggestionStatus.Pending,
      }),
    ).toEqual({ page: 1, limit: 50, status: EPartnerMergeSuggestionStatus.Pending });
  });

  it('leaves the status out when every status is asked for', () => {
    expect(
      toPartnerMergeSuggestionListQuery({ q: 'minh an', page: 3, status: PARTNER_FILTER_ALL }),
    ).toEqual({
      q: 'minh an',
      page: 3,
      limit: 50,
      status: undefined,
    });
  });

  it.each([EPartnerMergeSuggestionStatus.Merged, EPartnerMergeSuggestionStatus.Rejected])(
    'asks for the %s suggestions as they are',
    (status) => {
      expect(toPartnerMergeSuggestionListQuery({ q: '', page: 1, status }).status).toBe(status);
    },
  );
});

describe('isPartnerMergeSuggestionListFiltered', () => {
  const waiting = { q: '', status: EPartnerMergeSuggestionStatus.Pending };

  it('is false only for every suggestion waiting', () => {
    expect(isPartnerMergeSuggestionListFiltered(waiting)).toBe(false);
  });

  it('is true for a search', () => {
    expect(isPartnerMergeSuggestionListFiltered({ ...waiting, q: 'minh an' })).toBe(true);
  });

  it.each<TPartnerMergeSuggestionStatusFilter>([
    EPartnerMergeSuggestionStatus.Merged,
    EPartnerMergeSuggestionStatus.Rejected,
    PARTNER_FILTER_ALL,
  ])('is true for the status %s', (status) => {
    expect(isPartnerMergeSuggestionListFiltered({ ...waiting, status })).toBe(true);
  });
});
