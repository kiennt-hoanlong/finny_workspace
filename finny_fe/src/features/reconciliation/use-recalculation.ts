import { useEffect, useRef, useState } from 'react';

import { EReconciliationRunStatus, ERunDiscrepancyList } from '@finny/shared';

import {
  useRecalculateBalancesMutation,
  useReconciliationRefresh,
  useReconciliationRunQuery,
} from './hooks';
import { RECALCULATION_POLL_MS } from './queries';

interface IRecalculationOptions {
  /** The recalculation this screen started is done: its run is what the screen shows next. */
  onDone: (runId: string) => void;
}

/**
 * "Tính lại số dư từ sổ" (UC 4.13 bước 9 đến 12): the note waits for the confirmation, then the
 * run that starts is asked about until it is done or failed. The recalculation itself is sent once:
 * a second press while one runs is the server's to refuse (QT-76 f).
 */
export const useRecalculation = ({ onDone }: IRecalculationOptions) => {
  const [pendingNote, setPendingNote] = useState<string | null>(null);
  const [watchedId, setWatchedId] = useState<string | null>(null);
  const start = useRecalculateBalancesMutation();
  const refresh = useReconciliationRefresh();
  // The key the detail of the same run reads with, so that one request serves both.
  const { data: watched } = useReconciliationRunQuery(
    watchedId === null ? null : { id: watchedId, list: ERunDiscrepancyList.Found, page: 1 },
    { refetchInterval: RECALCULATION_POLL_MS },
  );

  const hasEnded = watched !== undefined && watched.status !== EReconciliationRunStatus.Running;
  const endedId = hasEnded ? watched.id : null;
  const isDone = watched?.status === EReconciliationRunStatus.Done;
  const seenId = useRef<string | null>(null);
  const { reset } = start;
  useEffect(() => {
    if (endedId === null || seenId.current === endedId) return;
    seenId.current = endedId;
    // Most recalculations end before their first read, so nobody saw this one run: the lists, read
    // as it started, still say that it does.
    void refresh();
    if (!isDone) return;
    // "A recalculation already runs", said to a second press, stopped being true.
    reset();
    onDone(endedId);
  }, [endedId, isDone, onDone, refresh, reset]);

  const confirm = (): void => {
    if (pendingNote === null) return;
    setPendingNote(null);
    start.mutate({ note: pendingNote }, { onSuccess: (run) => setWatchedId(run.id) });
  };

  /** Forgets a refusal and a failed run: the user moved on to something else. */
  const dismiss = (): void => {
    start.reset();
    if (watched?.status === EReconciliationRunStatus.Failed) setWatchedId(null);
  };

  return {
    isAsking: pendingNote !== null,
    isStarting: start.isPending,
    /** Why the server refused to start. */
    error: start.error,
    /** The run this screen started, while it runs and once it failed. */
    watchedRun: isDone ? undefined : watched,
    ask: setPendingNote,
    cancel: (): void => setPendingNote(null),
    confirm,
    dismiss,
  };
};

export type TRecalculation = ReturnType<typeof useRecalculation>;
