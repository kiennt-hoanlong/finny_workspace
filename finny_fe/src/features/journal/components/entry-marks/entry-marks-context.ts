import { createContext, use } from 'react';

import type { IJournalEntryImportOrigin } from '@finny/shared';

/**
 * What a draft made of a catch-up file still lacks: what the file got wrong, and what it left empty.
 * `lines`: those that came from a file; any other was typed since.
 */
export type TEntryGaps = Pick<IJournalEntryImportOrigin, 'issues' | 'lines' | 'marks'>;

/** Of an entry that lacks nothing: the same each time, for the tables that read it. */
export const NO_GAPS: TEntryGaps = { marks: [], issues: [], lines: [] };

/**
 * What a draft still lacks, as it was last read. The three tables of its form say it under the row
 * it is about. Empty around any other form.
 */
export const EntryMarksContext = createContext<TEntryGaps>(NO_GAPS);

/** Of the lines of a row: one, or the two of a pair. */
export const pickGapsOf = (
  { marks, issues, lines }: TEntryGaps,
  lineIds: readonly (string | undefined)[],
): TEntryGaps => {
  const isOfRow = ({ lineId }: { lineId: string | null }): boolean =>
    lineId !== null && lineIds.includes(lineId);
  return {
    marks: marks.filter(isOfRow),
    issues: issues.filter(isOfRow),
    lines: lines.filter(isOfRow),
  };
};

export const useRowGaps = (): ((...lineIds: (string | undefined)[]) => TEntryGaps) => {
  const gaps = use(EntryMarksContext);
  return (...lineIds) => pickGapsOf(gaps, lineIds);
};
