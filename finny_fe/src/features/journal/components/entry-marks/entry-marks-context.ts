import { createContext, use } from 'react';

import type { TJournalEntryImportMark } from '@finny/shared';

/**
 * What the catch-up file of a draft left out of it, as the draft was last read. The three tables of
 * its form say each mark under the row it is about. Empty around any other form.
 */
export const EntryMarksContext = createContext<readonly TJournalEntryImportMark[]>([]);

/** The marks of a row of the form: of its line, or of the two lines of a pair. */
export const useRowMarks = (): ((
  ...lineIds: (string | undefined)[]
) => TJournalEntryImportMark[]) => {
  const marks = use(EntryMarksContext);
  return (...lineIds) => marks.filter(({ lineId }) => lineId !== null && lineIds.includes(lineId));
};
