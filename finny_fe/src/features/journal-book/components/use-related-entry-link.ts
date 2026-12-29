import { ON_BOOK_ENTRY_STATUSES } from '@finny/shared';
import { useLocation } from 'react-router';

import { journalEntryPath, keepMisaList, misaEntryPath } from '@/features/journal';

import type { EJournalEntryStatus, IRelatedJournalEntry } from '@finny/shared';
import type { LinkProps } from 'react-router';

/** On the books, so in their MISA version too: a draft opens on its own page. */
const ON_BOOKS: readonly EJournalEntryStatus[] = ON_BOOK_ENTRY_STATUSES;

/**
 * Where an entry tied to this one opens. From the MISA version the links stay in it, and lead on to
 * the list this page was opened from.
 */
export const useRelatedEntryLink = (isMisaVersion: boolean) => {
  const list = keepMisaList(useLocation().state);
  return ({ id, status }: IRelatedJournalEntry): Pick<LinkProps, 'state' | 'to'> =>
    isMisaVersion
      ? { to: ON_BOOKS.includes(status) ? misaEntryPath(id) : journalEntryPath(id), state: list }
      : { to: journalEntryPath(id) };
};
