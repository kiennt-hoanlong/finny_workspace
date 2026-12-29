import { OFF_BOOK_ENTRY_STATUSES } from '@finny/shared';
import {
  createSerializer,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs';

import { JOURNAL_DRAFTS_PATH } from '@/features/journal';

import type { IGeneralJournalQuery, IJournalEntryListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** How long a search box of the books waits after the last keystroke before it searches. */
export const BOOK_SEARCH_DEBOUNCE_MS = 300;

/**
 * URL state of "Sổ Nhật ký chung". `period` is the id of a period; without it the journal opens on
 * the period today falls in.
 */
export const generalJournalSearchParams = {
  period: parseAsString,
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  missingAttachment: parseAsBoolean.withDefault(false),
};

export type TGeneralJournalParams = inferParserType<typeof generalJournalSearchParams>;

/** Whether the search or the mark hides lines of the period. Choosing a period hides none. */
export const isGeneralJournalFiltered = ({
  q,
  missingAttachment,
}: TGeneralJournalParams): boolean => q.trim() !== '' || missingAttachment;

/**
 * What `GET /general-journal` is asked for the journal the URL describes. A page edited by hand to
 * less than the first one asks for the first one.
 */
export const toGeneralJournalQuery = ({
  period,
  q,
  page,
  missingAttachment,
}: TGeneralJournalParams): IGeneralJournalQuery => ({
  page: Math.max(1, page),
  periodId: period ?? undefined,
  q: q.trim(),
  missingAttachment,
});

/**
 * URL state of the tab "Bút toán nháp và đã hủy". Without `year` the tab opens on the fiscal year
 * of the current period.
 */
export const draftEntriesSearchParams = {
  year: parseAsInteger,
  /**
   * The id of one period (FIN-02 4.4 3b: the drafts that keep a period from locking). Only the
   * address sets it: the design of the tab (Figma 1475:254875) has no period control.
   */
  period: parseAsString,
  /**
   * `DRAFT` or `CANCELLED`, also set by the address only (3b: "lọc sẵn bút toán nháp"). Left out:
   * both, as the tab opens.
   */
  status: parseAsStringLiteral(OFF_BOOK_ENTRY_STATUSES),
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
};

export type TDraftEntriesParams = inferParserType<typeof draftEntriesSearchParams>;

/** What `GET /journal-entries` is asked for the tab the URL describes, in `fiscalYear`. */
export const toJournalEntryListQuery = (
  { q, page, period, status }: TDraftEntriesParams,
  fiscalYear: number,
): IJournalEntryListQuery => ({
  page: Math.max(1, page),
  fiscalYear,
  ...(period ? { periodId: period } : {}),
  ...(status ? { status } : {}),
  q: q.trim(),
});

const withDraftEntriesParams = createSerializer(draftEntriesSearchParams);

/** The address of the tab with the filters on screen, from the first page on. */
export const toDraftEntriesPath = (params: TDraftEntriesParams): string =>
  withDraftEntriesParams(JOURNAL_DRAFTS_PATH, { ...params, page: null });

/** The page of an entry: `line` is the line a trace came for, which the page marks (chốt 1.1). */
export const journalEntrySearchParams = {
  line: parseAsString,
};
