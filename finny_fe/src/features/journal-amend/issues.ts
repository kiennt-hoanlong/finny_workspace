import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

/**
 * The reversal the original already has (`JOURNAL_ENTRY_REVERSAL_EXISTS`), for the link "Bút toán …
 * đã có bút toán đảo …"; `null` for any other failure.
 */
export const readExistingReversalId = (error: unknown): string | null =>
  hasErrorCode(error, EApiErrorCode.JournalEntryReversalExists)
    ? (error.mentions[0] ?? null)
    : null;
