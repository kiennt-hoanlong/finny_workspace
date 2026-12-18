import { EApiErrorCode } from '@finny/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode } from '@/lib';

import { bulkAssignCashFlow, splitCashFlowLine, updateCashFlowLine } from './api';
import { cashFlowKeys, cashFlowLineOptions, cashFlowLinesOptions } from './queries';

import type { ICashFlowLineListQuery } from '@finny/shared';

/**
 * "Dòng tiền" of one period: `meta.unclassified` is the callout. A page or a filter changed keeps
 * the rows shown until the next ones arrive.
 */
export const useCashFlowLinesQuery = (query: ICashFlowLineListQuery | null) =>
  useQuery({ ...cashFlowLinesOptions(query), placeholderData: keepPreviousData });

/** The box "Sửa chỉ tiêu lưu chuyển tiền": the line, why it has its indicator, and its group. */
export const useCashFlowLineQuery = (id: string | null) => useQuery(cashFlowLineOptions(id));

/**
 * Reads the cash lines again after a change of indicator, and the entries read on their own, whose
 * page lists the cash lines too. The books do not move: an indicator changes no amount. Also after
 * a change refused because the line is no longer what the page read.
 */
const useCashFlowRefresh = () => {
  const queryClient = useQueryClient();
  const refresh = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: cashFlowKeys.all }),
      queryClient.invalidateQueries({ queryKey: journalEntryKeys.details() }),
    ]);
  };
  const refreshWhenOutdated = (error: Error): void => {
    const isOutdated = hasErrorCode(
      error,
      EApiErrorCode.CashFlowLineStale,
      EApiErrorCode.CashFlowLineNotFound,
      EApiErrorCode.CashFlowEntryNotPosted,
      EApiErrorCode.CashFlowEntryIsReversal,
      EApiErrorCode.PeriodLocked,
    );
    if (isOutdated) void refresh();
  };
  return { onSuccess: refresh, onError: refreshWhenOutdated };
};

/** A refused change of a locked period: `readLockedPeriod(error)` of `@/features/journal`. */
export const useUpdateCashFlowLineMutation = () =>
  useMutation({ mutationFn: updateCashFlowLine, ...useCashFlowRefresh() });

/** Parts that do not add up: `readSplitMismatch(error)`. */
export const useSplitCashFlowLineMutation = () =>
  useMutation({ mutationFn: splitCashFlowLine, ...useCashFlowRefresh() });

/** Resolves with both figures: the lines changed and those left, with why (G6 mục 8). */
export const useBulkAssignCashFlowMutation = () =>
  useMutation({ mutationFn: bulkAssignCashFlow, ...useCashFlowRefresh() });
