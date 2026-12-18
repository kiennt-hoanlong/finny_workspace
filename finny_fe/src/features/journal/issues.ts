import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

import { journalIssueSchema } from './schemas';

import type { IJournalIssue } from '@finny/shared';

/**
 * Everything wrong with an entry that could not be saved, posted or corrected, all at once (UC 4.4).
 * Empty for any other failure. An entry of the list this app does not know, from a newer backend, is
 * left out: the form still says the entry was refused, by the code of the error.
 */
export const readJournalIssues = (error: unknown): IJournalIssue[] => {
  const isListed = hasErrorCode(
    error,
    EApiErrorCode.JournalEntryInvalid,
    EApiErrorCode.JournalEntryPostBlocked,
    EApiErrorCode.JournalEntryAmendBlocked,
  );
  if (!isListed) return [];
  return error.details.flatMap((detail) => {
    const parsed = journalIssueSchema.safeParse(detail);
    return parsed.success ? [parsed.data] : [];
  });
};
