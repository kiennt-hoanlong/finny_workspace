import { queryOptions } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';

import { getMisaEntry, getMisaEntryHistory } from './api';

/** Under the keys of the entries: a change of the original changes what this version holds too. */
export const misaEntryKeys = {
  all: [...journalEntryKeys.all, 'misa-version'] as const,
  /** Everything read of one entry. */
  entry: (id: string) => [...misaEntryKeys.all, id] as const,
  detail: (id: string) => [...misaEntryKeys.entry(id), 'detail'] as const,
  history: (id: string) => [...misaEntryKeys.entry(id), 'history'] as const,
};

export const misaEntryOptions = (id: string) =>
  queryOptions({ queryKey: misaEntryKeys.detail(id), queryFn: async () => getMisaEntry(id) });

export const misaEntryHistoryOptions = (id: string) =>
  queryOptions({
    queryKey: misaEntryKeys.history(id),
    queryFn: async () => getMisaEntryHistory(id),
  });
