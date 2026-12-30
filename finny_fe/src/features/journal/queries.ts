import { queryOptions, skipToken } from '@tanstack/react-query';

import { KEPT_AFTER_WRITE } from '@/lib';

import {
  getAccountingLookups,
  getAccountingOverview,
  getBookFilterLookups,
  getBookRate,
  getJournalEntry,
  getJournalEntryCopy,
  getNextDocumentNumber,
  getPartnerTerms,
  getPostingSuggestions,
  previewJournalEntry,
  searchLookupEmployees,
} from './api';

import type {
  IBookRateQuery,
  INextDocumentNumberQuery,
  IPostingSuggestionQuery,
  IPreviewJournalEntryInput,
} from '@finny/shared';

import type { IJournalEntryCopyQuery } from './types';

/** What is read again after any write to the entries of the company. */
export const journalEntryKeys = {
  all: ['journal-entries'] as const,
  overview: () => [...journalEntryKeys.all, 'overview'] as const,
  /** Every entry read on its own: what a change of cash flow indicators reads again. */
  details: () => [...journalEntryKeys.all, 'detail'] as const,
  detail: (id: string | null) => [...journalEntryKeys.details(), id] as const,
  preview: (input: IPreviewJournalEntryInput | null) =>
    [...journalEntryKeys.all, 'preview', input] as const,
  nextDocumentNumber: (query: INextDocumentNumberQuery | null) =>
    [...journalEntryKeys.all, 'next-document-number', query] as const,
  postingSuggestions: (query: IPostingSuggestionQuery | null) =>
    [...journalEntryKeys.all, 'posting-suggestions', query] as const,
  bookRate: (query: IBookRateQuery) => [...journalEntryKeys.all, 'book-rate', query] as const,
};

/** Apart from the keys above: a form filled from a copy must not be filled again under the user. */
export const journalEntryCopyKeys = {
  all: ['journal-entry-copies'] as const,
  detail: (query: IJournalEntryCopyQuery | null) => [...journalEntryCopyKeys.all, query] as const,
};

/** FIN-02 catalogues. Apart from the entries: writing an entry changes none of them. */
export const accountingLookupKeys = {
  all: ['accounting-lookups'] as const,
  lists: () => [...accountingLookupKeys.all, 'lists'] as const,
  employees: (q: string) => [...accountingLookupKeys.all, 'employees', q] as const,
  bookFilters: () => [...accountingLookupKeys.all, 'book-filters'] as const,
  bookEmployees: (q: string) => [...accountingLookupKeys.all, 'book-employees', q] as const,
  bookEmployee: (id: string | null) => [...accountingLookupKeys.all, 'book-employee', id] as const,
  partnerTerms: () => [...accountingLookupKeys.all, 'partner-terms'] as const,
  partnerTermsOf: (partnerIds: string[]) =>
    [...accountingLookupKeys.partnerTerms(), partnerIds] as const,
};

/** A catalogue changes a few times a year: a form does not read it again each time it opens. */
const LOOKUPS_STALE_MS = 5 * 60_000;

// Each takes `null` while the form does not say enough to ask: nothing is sent then.

/** The page of an entry, and the form of a draft; `null` while the address gives no id. */
export const journalEntryDetailOptions = (id: string | null) =>
  queryOptions({
    queryKey: journalEntryKeys.detail(id),
    queryFn: id ? async () => getJournalEntry(id) : skipToken,
  });

export const journalEntryPreviewOptions = (input: IPreviewJournalEntryInput | null) =>
  queryOptions({
    queryKey: journalEntryKeys.preview(input),
    queryFn: input ? async () => previewJournalEntry(input) : skipToken,
    // Each change of the form is another key: none is worth keeping once the form moved on.
    gcTime: 0,
  });

/** The number is only expected: someone else may take it, so it is asked again each time. */
export const nextDocumentNumberOptions = (query: INextDocumentNumberQuery | null) =>
  queryOptions({
    queryKey: journalEntryKeys.nextDocumentNumber(query),
    queryFn: query ? async () => getNextDocumentNumber(query) : skipToken,
    staleTime: 0,
  });

export const postingSuggestionsOptions = (query: IPostingSuggestionQuery | null) =>
  queryOptions({
    queryKey: journalEntryKeys.postingSuggestions(query),
    queryFn: query ? async () => getPostingSuggestions(query) : skipToken,
  });

/**
 * Every entry posted on the fund source moves it, whoever posts it. `always`: a save waits for it,
 * so offline it fails at once instead of holding the form until the network is back. Once failed,
 * only the form asks for it again: "Thử lại" also fills in the dong that wait for the answer.
 */
export const bookRateOptions = (query: IBookRateQuery) =>
  queryOptions({
    queryKey: journalEntryKeys.bookRate(query),
    queryFn: async () => getBookRate(query),
    staleTime: 0,
    networkMode: 'always',
    refetchOnWindowFocus: ({ state }) => state.status !== 'error',
  });

/** Read once each time a form opens: it holds the date and the rates of that moment. */
export const journalEntryCopyOptions = (query: IJournalEntryCopyQuery | null) =>
  queryOptions({
    queryKey: journalEntryCopyKeys.detail(query),
    queryFn: query ? async () => getJournalEntryCopy(query) : skipToken,
    staleTime: Infinity,
    meta: KEPT_AFTER_WRITE,
    gcTime: 0,
  });

/** Under the keys of the entries: a draft saved, posted or deleted changes the count. */
export const accountingOverviewOptions = () =>
  queryOptions({ queryKey: journalEntryKeys.overview(), queryFn: getAccountingOverview });

export const accountingLookupsOptions = () =>
  queryOptions({
    queryKey: accountingLookupKeys.lists(),
    queryFn: getAccountingLookups,
    staleTime: LOOKUPS_STALE_MS,
  });

/**
 * Pass the ids in one order. Someone may change the days of credit while the form is open: they are
 * asked for again before each save. `always`: a save waits for them, as it does for a book rate.
 */
export const partnerTermsOptions = (partnerIds: string[]) =>
  queryOptions({
    queryKey: accountingLookupKeys.partnerTermsOf(partnerIds),
    queryFn: partnerIds.length > 0 ? async () => getPartnerTerms(partnerIds) : skipToken,
    staleTime: 0,
    networkMode: 'always',
  });

/** Nothing is asked until something is typed. */
export const employeeLookupOptions = (q: string) =>
  queryOptions({
    queryKey: accountingLookupKeys.employees(q),
    queryFn: q ? async () => searchLookupEmployees({ q }) : skipToken,
    staleTime: LOOKUPS_STALE_MS,
  });

export const bookFilterLookupsOptions = () =>
  queryOptions({
    queryKey: accountingLookupKeys.bookFilters(),
    queryFn: getBookFilterLookups,
    staleTime: LOOKUPS_STALE_MS,
  });

/** Of the filters of the books: before anything is typed, the first employees by code. */
export const bookEmployeesOptions = (q: string) =>
  queryOptions({
    queryKey: accountingLookupKeys.bookEmployees(q),
    queryFn: async () => searchLookupEmployees({ q, includesResigned: true }),
    staleTime: LOOKUPS_STALE_MS,
  });

/** One employee by id, or none; `null` while there is nobody to read. */
export const bookEmployeeOptions = (id: string | null) =>
  queryOptions({
    queryKey: accountingLookupKeys.bookEmployee(id),
    queryFn: id ? async () => searchLookupEmployees({ q: '', id }) : skipToken,
    staleTime: LOOKUPS_STALE_MS,
  });
