import { queryOptions, skipToken } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { KEPT_AFTER_WRITE } from '@/lib';

import { getJournalAmendCheck, getJournalRevision, getJournalRevisions } from './api';

import type { IJournalRevisionRef } from './types';

export const journalAmendKeys = {
  /**
   * Under the keys of the entries: any write to an entry, here or in another feature, reads the
   * check and the history again.
   */
  all: [...journalEntryKeys.all, 'amend'] as const,
  check: (id: string | null, version?: number) =>
    [...journalAmendKeys.all, 'check', id, version] as const,
  revisions: (id: string | null) => [...journalAmendKeys.all, 'revisions', id] as const,
  revision: (ref: IJournalRevisionRef | null) =>
    [...journalAmendKeys.all, 'revision', ref] as const,
};

// Each takes `null` while the address gives no entry: nothing is sent then.

/** Never trusted: a period is locked, the entry changed, by someone else at any moment. */
export const journalAmendCheckOptions = (id: string | null, version?: number) =>
  queryOptions({
    queryKey: journalAmendKeys.check(id, version),
    queryFn: id ? async ({ signal }) => getJournalAmendCheck(id, version, signal) : skipToken,
    staleTime: 0,
  });

export const journalRevisionsOptions = (id: string | null) =>
  queryOptions({
    queryKey: journalAmendKeys.revisions(id),
    queryFn: id ? async ({ signal }) => getJournalRevisions(id, signal) : skipToken,
  });

/** A revision is never changed once written (QT-29): it is read once. */
export const journalRevisionOptions = (ref: IJournalRevisionRef | null) =>
  queryOptions({
    queryKey: journalAmendKeys.revision(ref),
    queryFn: ref ? async ({ signal }) => getJournalRevision(ref, signal) : skipToken,
    staleTime: Infinity,
    meta: KEPT_AFTER_WRITE,
  });
