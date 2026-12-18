import { parseAsBoolean, parseAsInteger, parseAsString } from 'nuqs';

import type { IGeneralJournalQuery } from '@finny/shared';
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
