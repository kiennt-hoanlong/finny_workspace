import { queryOptions } from '@tanstack/react-query';

import {
  getEntryImportById,
  getEntryImportEntries,
  getEntryImportIssues,
  getEntryImports,
  reviewEntryImportCheck,
} from './api';

import type { ICreateEntryImportInput, IEntryImportPageQuery } from '@finny/shared';

export const entryImportKeys = {
  all: ['entry-imports'] as const,
  lists: () => [...entryImportKeys.all, 'list'] as const,
  list: (query: IEntryImportPageQuery) => [...entryImportKeys.lists(), query] as const,
  detail: (id: string) => [...entryImportKeys.all, 'detail', id] as const,
  /** Under the import's key: whatever is done to the import reads its entries again. */
  entries: (id: string, query: IEntryImportPageQuery) =>
    [...entryImportKeys.detail(id), 'entries', query] as const,
  issues: (id: string, query: IEntryImportPageQuery) =>
    [...entryImportKeys.detail(id), 'issues', query] as const,
  check: (checkId: string) => [...entryImportKeys.all, 'check', checkId] as const,
  review: ({ checkId, choices }: ICreateEntryImportInput) =>
    [...entryImportKeys.check(checkId), 'review', choices] as const,
};

// The drafts of an import are edited, deleted and posted on the screens of the entries, and a check
// reads the catalogues and the books: nothing here is trusted for a while. Each is read again
// whenever a page that shows it opens.

export const entryImportListOptions = (query: IEntryImportPageQuery) =>
  queryOptions({
    queryKey: entryImportKeys.list(query),
    queryFn: async () => getEntryImports(query),
    staleTime: 0,
  });

export const entryImportDetailOptions = (id: string) =>
  queryOptions({
    queryKey: entryImportKeys.detail(id),
    queryFn: async () => getEntryImportById(id),
    staleTime: 0,
  });

export const entryImportEntryListOptions = (id: string, query: IEntryImportPageQuery) =>
  queryOptions({
    queryKey: entryImportKeys.entries(id, query),
    queryFn: async () => getEntryImportEntries(id, query),
    staleTime: 0,
  });

export const entryImportIssueListOptions = (id: string, query: IEntryImportPageQuery) =>
  queryOptions({
    queryKey: entryImportKeys.issues(id, query),
    queryFn: async () => getEntryImportIssues(id, query),
    staleTime: 0,
  });

/**
 * What a file makes, by the choices made on it. It is a POST for the size of the choices only, and
 * may be sent again. Large, and of use only while its page shows it: it is dropped with the page.
 */
export const entryImportReviewOptions = (input: ICreateEntryImportInput) =>
  queryOptions({
    queryKey: entryImportKeys.review(input),
    queryFn: async () => reviewEntryImportCheck(input),
    staleTime: 0,
    gcTime: 0,
  });
