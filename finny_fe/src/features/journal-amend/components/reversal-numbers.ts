import { findOriginalEntry } from '@/features/journal';

import type { IJournalEntryDetail } from '@finny/shared';

/** What the questions of UC 4.5 1d name: a reversal, and the entry it turns around. */
export const getReversalNumbers = (entry: IJournalEntryDetail) => ({
  entryNumber: entry.entryNumber ?? '',
  originalNumber: findOriginalEntry(entry)?.entryNumber ?? '',
});
