import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

import { journalIssueSchema } from './schemas';

import type { IJournalIssue } from '@finny/shared';

/**
 * Everything wrong with an entry that could not be saved, posted or corrected, all at once (UC 4.4),
 * or with the entries of an import that could not be cancelled together (UC 4.17, 7c). Empty for any other failure. An entry of the list this app does not know, from a newer backend, is
 * left out: the form still says the entry was refused, by the code of the error.
 */
export const readJournalIssues = (error: unknown): IJournalIssue[] => {
  const isListed = hasErrorCode(
    error,
    EApiErrorCode.JournalEntryInvalid,
    EApiErrorCode.JournalEntryPostBlocked,
    EApiErrorCode.JournalEntryAmendBlocked,
    EApiErrorCode.EntryImportCancelBlocked,
  );
  if (!isListed) return [];
  return error.details.flatMap((detail) => {
    const parsed = journalIssueSchema.safeParse(detail);
    return parsed.success ? [parsed.data] : [];
  });
};

/**
 * The locked period a write was refused for (`PERIOD_LOCKED`), `YYYY-MM`; `null` for any other
 * failure. A payroll import and a change of a cash flow indicator are refused this way (chốt 6b A11).
 */
export const readLockedPeriod = (error: unknown): string | null =>
  hasErrorCode(error, EApiErrorCode.PeriodLocked) ? (error.mentions[0] ?? null) : null;
