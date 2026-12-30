import { useCallback, useEffect, useRef } from 'react';

import { EApiErrorCode, EReconciliationRunStatus, ERunDiscrepancyList } from '@finny/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode } from '@/lib';

import {
  downloadDiscrepancyAttachment,
  recalculateBalances,
  resolveDiscrepancy,
  uploadEvidenceFile,
} from './api';
import {
  openDiscrepancyListOptions,
  reconciliationKeys,
  reconciliationRunListOptions,
  reconciliationRunOptions,
} from './queries';
import { isOutdatedLine } from './resolve-errors';

import type {
  IOpenDiscrepancyListQuery,
  IReconciliationRunDetail,
  IReconciliationRunListQuery,
  IResolvedDiscrepancies,
} from '@finny/shared';

import type { IReconciliationRunQuery, IReconciliationRunWatch } from './types';

/** The runs, newest first. The page on screen stays while the next one loads. */
export const useReconciliationRunsQuery = (query: IReconciliationRunListQuery) =>
  useQuery({ ...reconciliationRunListOptions(query), placeholderData: keepPreviousData });

/** "Dòng chưa xử lý"; `data.meta.total` is the number on the tab. */
export const useOpenDiscrepanciesQuery = (query: IOpenDiscrepancyListQuery = {}) =>
  useQuery({ ...openDiscrepancyListOptions(query), placeholderData: keepPreviousData });

/**
 * Reads again all that a marking or a recalculation changes: the runs, their lines, the open lines,
 * and the count of the "Kế toán" page. The function is the same one on every render.
 */
export const useReconciliationRefresh = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: reconciliationKeys.all }),
      queryClient.invalidateQueries({ queryKey: journalEntryKeys.overview() }),
    ]);
  }, [queryClient]);
};

/** Once a run that was read as `RUNNING` is read as stopped, reads again what it changed. */
const useRefreshWhenRunStops = (run: IReconciliationRunDetail | undefined): void => {
  const refresh = useReconciliationRefresh();
  const runningId = useRef<string | null>(null);
  useEffect(() => {
    if (!run) return;
    const isRunning = run.status === EReconciliationRunStatus.Running;
    const hasStopped = runningId.current === run.id && !isRunning;
    runningId.current = isRunning ? run.id : null;
    if (hasStopped) void refresh();
  }, [run, refresh]);
};

/**
 * A run with one page of its lines; `null` while no run is chosen. With `refetchInterval`
 * (`RECALCULATION_POLL_MS`), a run that is `RUNNING` is read again on that beat until it is done or
 * failed, and what it changed is then read again. The recalculation itself is never sent again.
 */
export const useReconciliationRunQuery = (
  query: IReconciliationRunQuery | null,
  { refetchInterval }: IReconciliationRunWatch = {},
) => {
  const result = useQuery(reconciliationRunOptions(query, refetchInterval));
  useRefreshWhenRunStops(result.data);
  return result;
};

/** Only keeps the file: no line changes until it is marked with the file in its list. */
export const useUploadEvidenceFileMutation = () => useMutation({ mutationFn: uploadEvidenceFile });

/**
 * Bước 6: the newest run that still has open lines, whatever the filters, with the periods of those
 * lines. `undefined` while it is not read yet, and when no run has one.
 */
export const useNewestOpenRun = (): IReconciliationRunDetail | undefined => {
  const { data } = useReconciliationRunsQuery({ openOnly: true, page: 1 });
  const newest = data?.items.find(({ openDiscrepancyCount }) => openDiscrepancyCount > 0);
  // The key the detail of the run on screen reads with: for that run, one request serves both.
  const detail = useReconciliationRunQuery(
    newest ? { id: newest.id, list: ERunDiscrepancyList.Found, page: 1 } : null,
  );
  return newest && detail.data;
};

interface IResolveDiscrepancyOptions {
  /** The line is closed and the lists are read again. */
  onDone: (result: IResolvedDiscrepancies) => void;
  /** Refused, since the line is no longer there to close (`isOutdatedLine`). */
  onOutdated: () => void;
}

/**
 * "Đánh dấu đã xử lý": answers how many lines it closed. A line someone else closed first, or that
 * is not there, is a refusal after which the lists are read again as well. What to say is given
 * here, not to `mutate`: read again, the lists take the form away, and with it the callbacks of
 * `mutate`.
 */
export const useResolveDiscrepancyMutation = ({
  onDone,
  onOutdated,
}: IResolveDiscrepancyOptions) => {
  const refresh = useReconciliationRefresh();
  return useMutation({
    mutationFn: resolveDiscrepancy,
    onSuccess: async (result) => {
      await refresh();
      onDone(result);
    },
    onError: (error) => {
      if (!isOutdatedLine(error)) return;
      onOutdated();
      void refresh();
    },
  });
};

/**
 * "Tính lại số dư từ sổ": answers the run, still `RUNNING`; watch it with
 * `useReconciliationRunQuery`. Refused while another one runs: the lists are read again, so that the
 * run that is running shows.
 */
export const useRecalculateBalancesMutation = () => {
  const refresh = useReconciliationRefresh();
  return useMutation({
    mutationFn: recalculateBalances,
    onSuccess: refresh,
    onError: (error) => {
      if (hasErrorCode(error, EApiErrorCode.RecalculationRunning)) void refresh();
    },
  });
};

/** Fetches an evidence file when it is asked for: nothing is cached, each click reads it again. */
export const useDiscrepancyAttachmentMutation = () =>
  useMutation({ mutationFn: downloadDiscrepancyAttachment });
