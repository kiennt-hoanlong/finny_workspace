import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { createLoader } from 'nuqs';

import {
  isPartnerMergeSuggestionListFiltered,
  partnerMergeSuggestionListSearchParams,
  toPartnerMergeSuggestionListQuery,
} from './merge-search-params';
import { PARTNER_FILTER_ALL } from './search-params';

const readUrl = createLoader(partnerMergeSuggestionListSearchParams);

describe('partnerMergeSuggestionListSearchParams', () => {
  it('opens on the first page of the suggestions waiting', () => {
    expect(readUrl('')).toEqual({ status: EPartnerMergeSuggestionStatus.Pending, page: 1 });
  });

  it('reads a status and a page from the URL', () => {
    expect(readUrl('?status=REJECTED&page=2')).toEqual({
      status: EPartnerMergeSuggestionStatus.Rejected,
      page: 2,
    });
    expect(readUrl('?status=all').status).toBe(PARTNER_FILTER_ALL);
  });

  it('falls back to its defaults for a status or a page edited into nonsense', () => {
    expect(readUrl('?status=DRAFT&page=two')).toEqual({
      status: EPartnerMergeSuggestionStatus.Pending,
      page: 1,
    });
  });
});

describe('toPartnerMergeSuggestionListQuery', () => {
  it('asks for the suggestions waiting, 50 to a page', () => {
    expect(
      toPartnerMergeSuggestionListQuery({ page: 1, status: EPartnerMergeSuggestionStatus.Pending }),
    ).toEqual({ page: 1, limit: 50, status: EPartnerMergeSuggestionStatus.Pending });
  });

  it('leaves the status out when every status is asked for', () => {
    expect(toPartnerMergeSuggestionListQuery({ page: 3, status: PARTNER_FILTER_ALL })).toEqual({
      page: 3,
      limit: 50,
      status: undefined,
    });
  });

  it.each([EPartnerMergeSuggestionStatus.Merged, EPartnerMergeSuggestionStatus.Rejected])(
    'asks for the %s suggestions as they are',
    (status) => {
      expect(toPartnerMergeSuggestionListQuery({ page: 1, status }).status).toBe(status);
    },
  );
});

describe('isPartnerMergeSuggestionListFiltered', () => {
  it('is false only for the suggestions waiting', () => {
    expect(
      isPartnerMergeSuggestionListFiltered({ status: EPartnerMergeSuggestionStatus.Pending }),
    ).toBe(false);
    expect(
      isPartnerMergeSuggestionListFiltered({ status: EPartnerMergeSuggestionStatus.Merged }),
    ).toBe(true);
    expect(
      isPartnerMergeSuggestionListFiltered({ status: EPartnerMergeSuggestionStatus.Rejected }),
    ).toBe(true);
    expect(isPartnerMergeSuggestionListFiltered({ status: PARTNER_FILTER_ALL })).toBe(true);
  });
});
