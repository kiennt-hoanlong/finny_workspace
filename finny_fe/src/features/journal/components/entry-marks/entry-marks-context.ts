import { createContext, use } from 'react';

import type { IJournalEntryImportOrigin } from '@finny/shared';

/** What a draft made of a catch-up file still lacks: what the file got wrong, and what it left empty. */
export type TEntryGaps = Pick<IJournalEntryImportOrigin, 'issues' | 'marks'>;

/** Of an entry that lacks nothing: the same each time, for the tables that read it. */
export const NO_GAPS: TEntryGaps = { marks: [], issues: [] };

/**
 * What a draft still lacks, as it was last read. The three tables of its form say it under the row
 * it is about. Empty around any other form.
 */
export const EntryMarksContext = createContext<TEntryGaps>(NO_GAPS);

/** Of the lines of a row: one, or the two of a pair. */
export const pickGapsOf = (
  { marks, issues }: TEntryGaps,
  lineIds: readonly (string | undefined)[],
): TEntryGaps => {
  const isOfRow = ({ lineId }: { lineId: string | null }): boolean =>
    lineId !== null && lineIds.includes(lineId);
  return { marks: marks.filter(isOfRow), issues: issues.filter(isOfRow) };
};

export const useRowGaps = (): ((...lineIds: (string | undefined)[]) => TEntryGaps) => {
  const gaps = use(EntryMarksContext);
  return (...lineIds) => pickGapsOf(gaps, lineIds);
};
