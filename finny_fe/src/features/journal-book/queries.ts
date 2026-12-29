import { queryOptions, skipToken } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';

import {
  getGeneralJournal,
  getJournalEntryHistory,
  getJournalEntryList,
  getLedgerIntegrity,
  getMisaExports,
  getMisaNewPartners,
} from './api';

import type {
  IGeneralJournalQuery,
  IJournalEntryListQuery,
  IMisaExportListQuery,
} from '@finny/shared';

export const journalBookKeys = {
  /**
   * Under the keys of the entries: a draft saved or deleted, an entry posted, amended, cancelled or
   * reversed is read again here without the form that did it knowing of this feature.
   */
  all: [...journalEntryKeys.all, 'book'] as const,
  generalJournals: () => [...journalBookKeys.all, 'general-journal'] as const,
  generalJournal: (query: IGeneralJournalQuery) =>
    [...journalBookKeys.generalJournals(), query] as const,
  entryLists: () => [...journalBookKeys.all, 'entry-list'] as const,
  entryList: (query: IJournalEntryListQuery) => [...journalBookKeys.entryLists(), query] as const,
  history: (id: string) => [...journalBookKeys.all, 'history', id] as const,
  misaExports: () => [...journalBookKeys.all, 'misa-exports'] as const,
  misaExportList: (query: IMisaExportListQuery) =>
    [...journalBookKeys.misaExports(), query] as const,
  misaNewPartners: (periodId: string) =>
    [...journalBookKeys.misaExports(), 'new-partners', periodId] as const,
  /** Apart from the entries: only the nightly check, or FIN-21 closing an incident, changes it. */
  ledgerIntegrity: () => ['ledger-integrity'] as const,
};

export const generalJournalOptions = (query: IGeneralJournalQuery) =>
  queryOptions({
    queryKey: journalBookKeys.generalJournal(query),
    queryFn: async () => getGeneralJournal(query),
  });

export const journalEntryListOptions = (query: IJournalEntryListQuery) =>
  queryOptions({
    queryKey: journalBookKeys.entryList(query),
    queryFn: async () => getJournalEntryList(query),
  });

export const journalEntryHistoryOptions = (id: string) =>
  queryOptions({
    queryKey: journalBookKeys.history(id),
    queryFn: async () => getJournalEntryHistory(id),
  });

export const misaExportListOptions = (query: IMisaExportListQuery) =>
  queryOptions({
    queryKey: journalBookKeys.misaExportList(query),
    queryFn: async () => getMisaExports(query),
  });

/** Asked each time, never from the cache: a partner, or an entry with one, may be new since. */
export const misaNewPartnersOptions = (periodId: string) =>
  queryOptions({
    queryKey: journalBookKeys.misaNewPartners(periodId),
    queryFn: periodId ? async () => getMisaNewPartners(periodId) : skipToken,
    staleTime: 0,
    gcTime: 0,
  });

export const ledgerIntegrityOptions = () =>
  queryOptions({ queryKey: journalBookKeys.ledgerIntegrity(), queryFn: getLedgerIntegrity });
