import { keepPreviousData, queryOptions, skipToken } from '@tanstack/react-query';

import { getCashFlowMappingChoices, getCashFlowMappings, lookUpCashFlow } from './api';

import type { ICashFlowLookupQuery, ICashFlowMappingListQuery } from '@finny/shared';

export const cashFlowMappingKeys = {
  all: ['cash-flow-mappings'] as const,
  list: (query: ICashFlowMappingListQuery) => [...cashFlowMappingKeys.all, 'list', query] as const,
  choices: () => [...cashFlowMappingKeys.all, 'choices'] as const,
  lookups: () => [...cashFlowMappingKeys.all, 'lookup'] as const,
  lookup: (query: ICashFlowLookupQuery | null) =>
    [...cashFlowMappingKeys.lookups(), query] as const,
};

/** The rows under a search and filters; those on screen stay while the next ones load. */
export const cashFlowMappingListOptions = (query: ICashFlowMappingListQuery) =>
  queryOptions({
    queryKey: cashFlowMappingKeys.list(query),
    queryFn: async ({ signal }) => getCashFlowMappings(query, signal),
    placeholderData: keepPreviousData,
  });

/** Read again each time a form opens: a sample transaction may have been stopped since. */
export const cashFlowMappingChoicesOptions = () =>
  queryOptions({
    queryKey: cashFlowMappingKeys.choices(),
    queryFn: async ({ signal }) => getCashFlowMappingChoices(signal),
    staleTime: 0,
  });

/** Read each time it is asked: another user may have changed the mapping since. `null` asks nothing. */
export const cashFlowLookupOptions = (query: ICashFlowLookupQuery | null) =>
  queryOptions({
    queryKey: cashFlowMappingKeys.lookup(query),
    queryFn: query ? async ({ signal }) => lookUpCashFlow(query, signal) : skipToken,
    staleTime: 0,
  });
