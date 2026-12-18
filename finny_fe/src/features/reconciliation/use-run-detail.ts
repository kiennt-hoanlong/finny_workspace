import { ERunDiscrepancyList } from '@finny/shared';

import { listsClosedLines } from './format';
import { useReconciliationRunQuery } from './hooks';
import { RECALCULATION_POLL_MS } from './queries';

/**
 * The run on screen with the page of lines its detail shows: the lines it found, or, for a
 * recalculation after which nothing differs, the lines it closed (Figma 747:53914). A run still
 * running is read again until it stops. `runId` is `null` while no run is chosen.
 */
export const useRunDetail = (runId: string | null, page: number) => {
  const found = useReconciliationRunQuery(
    runId === null ? null : { id: runId, list: ERunDiscrepancyList.Found, page },
    { refetchInterval: RECALCULATION_POLL_MS },
  );
  const showsClosed = found.data ? listsClosedLines(found.data) : false;
  const closed = useReconciliationRunQuery(
    runId !== null && showsClosed ? { id: runId, list: ERunDiscrepancyList.Closed, page } : null,
  );
  const shown = showsClosed ? closed : found;

  return {
    run: found.data,
    lines: shown.data?.discrepancies,
    showsClosed,
    isPending: runId !== null && shown.isPending,
    error: found.error ?? closed.error,
    refetch: (): void => {
      void found.refetch();
      if (showsClosed) void closed.refetch();
    },
  };
};
