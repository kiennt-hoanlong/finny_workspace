import { EApiErrorCode, ECashFlowSkipReason } from '@finny/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode } from '@/lib';

import { bulkAssignCashFlow, splitCashFlowLine, updateCashFlowLine } from './api';
import { cashFlowKeys, cashFlowLineOptions, cashFlowLinesOptions } from './queries';

import type { IBulkAssignCashFlowResult, ICashFlowLineListQuery } from '@finny/shared';

interface IIndicatorWrite<TArgs extends unknown[] = []> {
  /**
   * The change is saved and the lines are read again: what to say, and which box to close. Given
   * here, not to `mutate`: its callbacks are dropped once the screen was left meanwhile.
   */
  onDone: (...args: TArgs) => void;
}

/**
 * "Dòng tiền" of the periods asked for: `meta.unclassifiedByPeriod` makes the callouts. A page or a
 * filter changed keeps the rows shown until the next ones arrive.
 */
export const useCashFlowLinesQuery = (query: ICashFlowLineListQuery | null) =>
  useQuery({ ...cashFlowLinesOptions(query), placeholderData: keepPreviousData });

/** The box "Sửa chỉ tiêu lưu chuyển tiền": the line, why it has its indicator, and its group. */
export const useCashFlowLineQuery = (id: string | null) => useQuery(cashFlowLineOptions(id));

/**
 * Reads the cash lines again after a change of indicator, and the entries read on their own, whose
 * page lists the cash lines too. The books do not move: an indicator changes no amount. Also after
 * a change refused because the line is no longer what the page read. A period found locked also
 * reads the overview again: the period cell and the red callout come from it (UF-5 F1).
 */
const useCashFlowRefresh = () => {
  const queryClient = useQueryClient();
  const refresh = async (periodLocked: boolean): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: cashFlowKeys.all }),
      queryClient.invalidateQueries({ queryKey: journalEntryKeys.details() }),
      ...(periodLocked
        ? [queryClient.invalidateQueries({ queryKey: journalEntryKeys.overview() })]
        : []),
    ]);
  };
  const refreshWhenOutdated = (error: Error): void => {
    const isOutdated = hasErrorCode(
      error,
      EApiErrorCode.CashFlowLineStale,
      EApiErrorCode.CashFlowLineChangedByYou,
      EApiErrorCode.JournalEntryChanged,
      EApiErrorCode.JournalEntryChangedByYou,
      EApiErrorCode.CashFlowLineNotFound,
      EApiErrorCode.CashFlowEntryNotPosted,
      EApiErrorCode.CashFlowEntryIsReversal,
      EApiErrorCode.PeriodLocked,
    );
    if (isOutdated) void refresh(hasErrorCode(error, EApiErrorCode.PeriodLocked));
  };
  return { refresh, onError: refreshWhenOutdated };
};

/** A refused change of a locked period: `readLockedPeriod(error)` of `@/features/journal`. */
export const useUpdateCashFlowLineMutation = ({ onDone }: IIndicatorWrite) => {
  const { refresh, onError } = useCashFlowRefresh();
  return useMutation({
    mutationFn: updateCashFlowLine,
    onSuccess: async () => {
      await refresh(false);
      onDone();
    },
    onError,
  });
};

/** Parts that do not add up: `readSplitMismatch(error)`. */
export const useSplitCashFlowLineMutation = ({ onDone }: IIndicatorWrite) => {
  const { refresh, onError } = useCashFlowRefresh();
  return useMutation({
    mutationFn: splitCashFlowLine,
    onSuccess: async () => {
      await refresh(false);
      onDone();
    },
    onError,
  });
};

/** Done with both figures: the lines changed and those left, with why (G6 mục 8). */
export const useBulkAssignCashFlowMutation = ({
  onDone,
}: IIndicatorWrite<[IBulkAssignCashFlowResult]>) => {
  const { refresh, onError } = useCashFlowRefresh();
  const skippedLocked = ({ skipped }: IBulkAssignCashFlowResult): boolean =>
    skipped.some(({ reason }) => reason === ECashFlowSkipReason.PeriodLocked);
  return useMutation({
    mutationFn: bulkAssignCashFlow,
    onSuccess: async (result) => {
      await refresh(skippedLocked(result));
      onDone(result);
    },
    onError,
  });
};
