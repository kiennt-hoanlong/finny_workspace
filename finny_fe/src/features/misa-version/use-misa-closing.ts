import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { isAnswerLost, refreshAfterWrite } from '@/lib';

import { closeMisaPeriod } from './api';
import { isMisaEntryOutdated } from './outdated';
import { misaOpenEntriesOptions } from './queries';

import type { IMisaClosingResult } from '@finny/shared';

/** What "Chốt version MISA" lists for a period (UC 4.19 bước 2), as it was when that was chosen. */
export const useOpenMisaEntriesQuery = (periodId: string) =>
  useQuery(misaOpenEntriesOptions(periodId));

/** Taken by the hook and not by `mutate`, as those of `useMisaEntryWrite`: a page left is told too. */
interface IMisaClosingEvents {
  /** Once the books are read again. */
  onDone: (result: IMisaClosingResult) => void;
  onFailed?: (error: Error) => void;
}

/**
 * "Chốt version MISA" (UC 4.19 bước 4). The books are read again: also when no answer tells whether
 * the period was closed, and after a refusal that says the list is behind, which stays as it is
 * until the dialog is opened again (4a).
 */
export const useCloseMisaPeriodMutation = ({ onDone, onFailed }: IMisaClosingEvents) => {
  const queryClient = useQueryClient();
  const readAgain = async (): Promise<void> =>
    refreshAfterWrite(queryClient, [journalEntryKeys.all]);

  return useMutation({
    mutationFn: closeMisaPeriod,
    onSuccess: async (result) => {
      await readAgain();
      onDone(result);
    },
    onError: (error) => {
      onFailed?.(error);
      if (isMisaEntryOutdated(error) || isAnswerLost(error)) void readAgain();
    },
  });
};
