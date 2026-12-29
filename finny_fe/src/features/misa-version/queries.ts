import { queryOptions } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { KEPT_AFTER_WRITE } from '@/lib';

import { getMisaEntry, getMisaEntryHistory, getOpenMisaEntries } from './api';

/** Under the keys of the entries: a change of the original changes what this version holds too. */
export const misaEntryKeys = {
  all: [...journalEntryKeys.all, 'misa-version'] as const,
  /** Everything read of one entry. */
  entry: (id: string) => [...misaEntryKeys.all, id] as const,
  detail: (id: string) => [...misaEntryKeys.entry(id), 'detail'] as const,
  history: (id: string) => [...misaEntryKeys.entry(id), 'history'] as const,
  /** The entries of a period that are not closed. */
  openEntries: (periodId: string) => [...misaEntryKeys.all, 'open-entries', periodId] as const,
};

export const misaEntryOptions = (id: string) =>
  queryOptions({ queryKey: misaEntryKeys.detail(id), queryFn: async () => getMisaEntry(id) });

export const misaEntryHistoryOptions = (id: string) =>
  queryOptions({
    queryKey: misaEntryKeys.history(id),
    queryFn: async () => getMisaEntryHistory(id),
  });

/**
 * Read once each time the period is chosen: the user marks what to leave open on the entries on
 * screen, and those are the ones closed. Whoever finds it behind opens the dialog again (4a).
 */
export const misaOpenEntriesOptions = (periodId: string) =>
  queryOptions({
    queryKey: misaEntryKeys.openEntries(periodId),
    queryFn: async () => getOpenMisaEntries(periodId),
    staleTime: Infinity,
    meta: KEPT_AFTER_WRITE,
    gcTime: 0,
  });
