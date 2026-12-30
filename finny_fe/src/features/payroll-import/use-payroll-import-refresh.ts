import { EApiErrorCode } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, refreshAfterWrite } from '@/lib';

import { payrollImportKeys } from './queries';

/** What says that the page shows an import, or a list, that is no longer what the server holds. */
const OUTDATED_CODES = [
  EApiErrorCode.PayrollImportStale,
  EApiErrorCode.PayrollImportRemoved,
  EApiErrorCode.PayrollImportNotDraft,
  EApiErrorCode.PayrollImportNotPosted,
  EApiErrorCode.PayrollImportNotFound,
  EApiErrorCode.PayrollImportMonthTaken,
];

/**
 * Reads the imports again after a write, and with them what the entries of the company feed: an
 * import makes, posts, cancels and deletes entries, which moves the figures of the "Kế toán" page.
 * Also after a refusal that says someone else acted first. The page of an import deleted since
 * keeps what it shows: a read that fails takes nothing off the screen.
 */
export const usePayrollImportRefresh = () => {
  const queryClient = useQueryClient();
  return {
    onSuccess: async () =>
      refreshAfterWrite(queryClient, [payrollImportKeys.all, journalEntryKeys.all]),
    onError: (error: Error): void => {
      if (!hasErrorCode(error, ...OUTDATED_CODES)) return;
      void queryClient.invalidateQueries({ queryKey: payrollImportKeys.all });
      void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
    },
  };
};
