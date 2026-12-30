import {
  EBooksVersion,
  EMisaEntryLabel,
  EMisaEntryState,
  OFF_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import {
  createSerializer,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs';

import { JOURNAL_DRAFTS_PATH, JOURNAL_PATH, toVersionAsk } from '@/features/journal';

import type {
  IGeneralJournalQuery,
  IJournalEntryListQuery,
  TGeneralJournalPrintInput,
} from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** How long a search box of the books waits after the last keystroke before it searches. */
export const BOOK_SEARCH_DEBOUNCE_MS = 300;

/** "Version" of a book (UC 4.7 bước 14): the original one unless the address says otherwise. */
export const booksVersionParser = parseAsStringLiteral(Object.values(EBooksVersion)).withDefault(
  EBooksVersion.Original,
);

/**
 * URL state of "Sổ Nhật ký chung". `period` is the id of a period; without it the journal opens on
 * the period today falls in.
 */
export const generalJournalSearchParams = {
  version: booksVersionParser,
  period: parseAsString,
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
  missingAttachment: parseAsBoolean.withDefault(false),
  /** "Trạng thái" and "Nhãn" of the MISA version (UC 4.18 bước 1): the original has neither. */
  misaState: parseAsStringLiteral(Object.values(EMisaEntryState)),
  misaLabel: parseAsStringLiteral(Object.values(EMisaEntryLabel)),
};

export type TGeneralJournalParams = inferParserType<typeof generalJournalSearchParams>;

/** The filters only the MISA version has. In the original they are not there, whatever the URL. */
export const getMisaFilters = ({
  version,
  misaState,
  misaLabel,
}: TGeneralJournalParams): Pick<TGeneralJournalParams, 'misaState' | 'misaLabel'> =>
  version === EBooksVersion.Misa ? { misaState, misaLabel } : { misaState: null, misaLabel: null };

/** Whether a filter hides lines of the period. Choosing a period or a version hides none. */
export const isGeneralJournalFiltered = (params: TGeneralJournalParams): boolean => {
  const { misaState, misaLabel } = getMisaFilters(params);
  return (
    params.q.trim() !== '' || params.missingAttachment || misaState !== null || misaLabel !== null
  );
};

/**
 * What `GET /general-journal` is asked for the journal the URL describes. A page edited by hand to
 * less than the first one asks for the first one.
 */
export const toGeneralJournalQuery = (params: TGeneralJournalParams): IGeneralJournalQuery => {
  const { version, period, q, page, missingAttachment } = params;
  const { misaState, misaLabel } = getMisaFilters(params);
  return {
    page: Math.max(1, page),
    periodId: period ?? undefined,
    q: q.trim(),
    missingAttachment,
    ...toVersionAsk(version),
    ...(misaState ? { misaState } : {}),
    ...(misaLabel ? { misaLabel } : {}),
  };
};

/** What a print of the journal the URL describes is asked for: its filters, whatever the page. */
export const toGeneralJournalPrintInput = (
  params: TGeneralJournalParams,
): TGeneralJournalPrintInput => {
  const { page: _page, ...filters } = toGeneralJournalQuery(params);
  return filters;
};

const withJournalParams = createSerializer(generalJournalSearchParams);

/** The address of the journal as it stands on screen: its version, period, filters and page. */
export const toGeneralJournalPath = (params: TGeneralJournalParams): string =>
  withJournalParams(JOURNAL_PATH, params);

/**
 * URL state of the tab "Bút toán nháp và đã hủy". Without `year` the tab opens on the fiscal year
 * of the current period. `period`, the id of one period, and `status` are the two boxes of "Bộ lọc
 * khác" (UC 4.7 bước 10); left out, they are "Tất cả". The dialog that locks a period links here
 * with all three (FIN-02 4.4 3b).
 */
export const draftEntriesSearchParams = {
  year: parseAsInteger,
  period: parseAsString,
  status: parseAsStringLiteral(OFF_BOOK_ENTRY_STATUSES),
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
};

export type TDraftEntriesParams = inferParserType<typeof draftEntriesSearchParams>;

/** Whether a filter hides entries of the fiscal year. */
export const isDraftEntriesFiltered = ({ q, period, status }: TDraftEntriesParams): boolean =>
  q.trim() !== '' || period !== null || status !== null;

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
