import { keepPreviousData, queryOptions, skipToken } from '@tanstack/react-query';

import { getNextSampleEntryCode, getSampleEntries, previewCashFlow } from './api';

import type { ISampleEntryCashFlowPreviewInput, ISampleEntryListQuery } from '@finny/shared';

export const sampleEntryKeys = {
  all: ['sample-entries'] as const,
  lists: () => [...sampleEntryKeys.all, 'list'] as const,
  list: (query: ISampleEntryListQuery) => [...sampleEntryKeys.lists(), query] as const,
  nextCode: () => [...sampleEntryKeys.all, 'next-code'] as const,
  cashFlow: (input: ISampleEntryCashFlowPreviewInput | null) =>
    [...sampleEntryKeys.all, 'cash-flow', input] as const,
};

/** The entries under a search and filters; the rows on screen stay while the next ones load. */
export const sampleEntryListOptions = (query: ISampleEntryListQuery) =>
  queryOptions({
    queryKey: sampleEntryKeys.list(query),
    queryFn: async ({ signal }) => getSampleEntries(query, signal),
    placeholderData: keepPreviousData,
  });

/** Read as the add form opens; another user may have taken the code meanwhile (4a). */
export const sampleEntryNextCodeOptions = () =>
  queryOptions({
    queryKey: sampleEntryKeys.nextCode(),
    queryFn: async ({ signal }) => getNextSampleEntryCode(signal),
    staleTime: 0,
  });

/** Where typed lines go on B03; `null` asks nothing. The last answer stays while the next loads. */
export const sampleEntryCashFlowOptions = (input: ISampleEntryCashFlowPreviewInput | null) =>
  queryOptions({
    queryKey: sampleEntryKeys.cashFlow(input),
    queryFn: input ? async ({ signal }) => previewCashFlow(input, signal) : skipToken,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
