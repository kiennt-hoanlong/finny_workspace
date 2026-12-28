import { EReconciliationRunStatus } from '@finny/shared';
import { queryOptions, skipToken } from '@tanstack/react-query';

import { isApiError } from '@/lib';

import { getOpenDiscrepancies, getReconciliationRun, getReconciliationRuns } from './api';

import type {
  IOpenDiscrepancyListQuery,
  IReconciliationRunDetail,
  IReconciliationRunListQuery,
} from '@finny/shared';

import type { IReconciliationRunQuery } from './types';

/** What is read again after a line is marked, a recalculation starts, or one ends. */
export const reconciliationKeys = {
  all: ['balance-reconciliation'] as const,
  runLists: () => [...reconciliationKeys.all, 'runs'] as const,
  runList: (query: IReconciliationRunListQuery) =>
    [...reconciliationKeys.runLists(), query] as const,
  runDetails: () => [...reconciliationKeys.all, 'run'] as const,
  runDetail: (query: IReconciliationRunQuery | null) =>
    [...reconciliationKeys.runDetails(), query] as const,
  openDiscrepancyLists: () => [...reconciliationKeys.all, 'open-discrepancies'] as const,
  openDiscrepancyList: (query: IOpenDiscrepancyListQuery) =>
    [...reconciliationKeys.openDiscrepancyLists(), query] as const,
};

/** V1 of the screen's plan: how often a recalculation that runs is asked about. */
export const RECALCULATION_POLL_MS = 3_000;

export const reconciliationRunListOptions = (query: IReconciliationRunListQuery) =>
  queryOptions({
    queryKey: reconciliationKeys.runList(query),
    queryFn: async ({ signal }) => getReconciliationRuns(query, signal),
  });

/**
 * The next read of a run that is watched. Only a run still `RUNNING` is read again. A refusal (4xx)
 * stops the watch: asking again gets the same answer. Told by `fetchFailureReason`: `error` is cleared
 * while the page keeps what it shows (`useRefusedReads`).
 */
const nextRunRead = (
  run: IReconciliationRunDetail | undefined,
  error: Error | null,
  interval: number | undefined,
): number | false => {
  const isRefused = isApiError(error) && error.status < 500;
  if (interval === undefined || isRefused) return false;
  return run?.status === EReconciliationRunStatus.Running ? interval : false;
};

/** `null` while no run is chosen: nothing is sent. With `refetchInterval`, a running run is watched. */
export const reconciliationRunOptions = (
  query: IReconciliationRunQuery | null,
  refetchInterval?: number,
) =>
  queryOptions({
    queryKey: reconciliationKeys.runDetail(query),
    queryFn: query ? async ({ signal }) => getReconciliationRun(query, signal) : skipToken,
    refetchInterval: ({ state }) =>
      nextRunRead(state.data, state.fetchFailureReason, refetchInterval),
  });

export const openDiscrepancyListOptions = (query: IOpenDiscrepancyListQuery) =>
  queryOptions({
    queryKey: reconciliationKeys.openDiscrepancyList(query),
    queryFn: async ({ signal }) => getOpenDiscrepancies(query, signal),
  });
