import { useEffect, useRef } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, isAnswerLost, refreshAfterWrite } from '@/lib';

import { payrollImportKeys } from './queries';

import type { QueryClient } from '@tanstack/react-query';

/** What says that the page shows an import, or a list, that is no longer what the server holds. */
const OUTDATED_CODES = [
  EApiErrorCode.PayrollImportStale,
  EApiErrorCode.PayrollImportRemoved,
  EApiErrorCode.PayrollImportNotDraft,
  EApiErrorCode.PayrollImportNotPosted,
  EApiErrorCode.PayrollImportNotFound,
];

const readImportsAgain = (queryClient: QueryClient): void => {
  void queryClient.invalidateQueries({ queryKey: payrollImportKeys.all });
  void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
};

/**
 * Reads the imports again after a write, and with them what the entries of the company feed: an
 * import makes, posts, cancels and deletes entries, which moves the figures of the "Kế toán" page.
 * Also after a refusal that says someone else acted first. The page of an import deleted since
 * keeps what it shows: a read that fails takes nothing off the screen.
 *
 * A write that got no answer may have been carried out: they are read once the dialog it was sent
 * from is closed. Not before: "Ghi sổ" pressed again there sends the version read first, by which
 * the backend knows it for the same press.
 */
export const usePayrollImportRefresh = () => {
  const queryClient = useQueryClient();
  const isInDoubt = useRef(false);
  const isClosed = useRef(false);

  useEffect(() => {
    isClosed.current = false;
    return () => {
      isClosed.current = true;
      if (isInDoubt.current) readImportsAgain(queryClient);
    };
  }, [queryClient]);

  /** An answer came: whatever was sent before it is known by it too. */
  const settle = (): void => {
    isInDoubt.current = false;
  };
  return {
    onSuccess: async (): Promise<void> => {
      settle();
      await refreshAfterWrite(queryClient, [payrollImportKeys.all, journalEntryKeys.all]);
    },
    onError: (error: Error): void => {
      if (isAnswerLost(error)) isInDoubt.current = true;
      const isReadNow = isInDoubt.current && isClosed.current;
      if (isReadNow || hasErrorCode(error, ...OUTDATED_CODES)) readImportsAgain(queryClient);
    },
    settle,
    readAgain: (): void => readImportsAgain(queryClient),
  };
};
