import { EApiErrorCode } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, refreshAfterWrite } from '@/lib';

import { payrollImportKeys } from './queries';

import type { InvalidateQueryFilters } from '@tanstack/react-query';

/** What says that the page shows an import, or a list, that is no longer what the server holds. */
const OUTDATED_CODES = [
  EApiErrorCode.PayrollImportStale,
  EApiErrorCode.PayrollImportNotDraft,
  EApiErrorCode.PayrollImportNotPosted,
  EApiErrorCode.PayrollImportNotFound,
  EApiErrorCode.PayrollImportMonthTaken,
];

/**
 * Reads the imports again after a write, and with them what the entries of the company feed: an
 * import makes, posts, cancels and deletes entries, which moves the figures of the "Kế toán" page.
 * Also after a refusal that says someone else acted first.
 */
export const usePayrollImportRefresh = () => {
  const queryClient = useQueryClient();

  const markOutdated = (refetchType?: InvalidateQueryFilters['refetchType']): void => {
    [payrollImportKeys.all, journalEntryKeys.all].forEach((queryKey) => {
      void queryClient.invalidateQueries({ queryKey, refetchType });
    });
  };

  return {
    onSuccess: async () =>
      refreshAfterWrite(queryClient, [payrollImportKeys.all, journalEntryKeys.all]),
    onError: (error: Error): void => {
      if (hasErrorCode(error, ...OUTDATED_CODES)) markOutdated();
      // Read again at once, the import would answer 404: its page would go, and with it the dialog
      // that says who deleted it.
      if (hasErrorCode(error, EApiErrorCode.PayrollImportRemoved)) markOutdated('none');
    },
  };
};
