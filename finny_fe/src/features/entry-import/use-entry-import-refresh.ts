import { useEffect, useRef } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, isAnswerLost, refreshAfterWrite } from '@/lib';

import { entryImportKeys } from './queries';

/**
 * Reads the imports again after something was done to a whole one, and with them what its entries
 * feed: the books, and the figures of the "Kế toán" page. Also after a refusal that says somebody
 * else acted first, and after an answer that never came, as it may have been carried out. An import
 * deleted since is read when a page next asks: now, its page would say that it is not there in
 * place of who deleted it.
 *
 * An answer that never came may be of a write still going on: they are read once more when the dialog
 * it was sent from closes, by when a large file is done.
 *
 * `goneId`: the import that was deleted, which is not read again.
 */
export const useEntryImportRefresh = () => {
  const queryClient = useQueryClient();
  const isInDoubt = useRef(false);

  useEffect(
    () => () => {
      if (!isInDoubt.current) return;
      void queryClient.invalidateQueries({ queryKey: entryImportKeys.all });
      void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
    },
    [queryClient],
  );

  return {
    refresh: async (goneId?: string): Promise<void> => {
      isInDoubt.current = false;
      const gone = goneId === undefined ? undefined : entryImportKeys.detail(goneId);
      await refreshAfterWrite(queryClient, [entryImportKeys.all, journalEntryKeys.all], gone);
    },
    onError: (error: Error): void => {
      const isGone = hasErrorCode(
        error,
        EApiErrorCode.EntryImportRemoved,
        EApiErrorCode.EntryImportNotFound,
      );
      isInDoubt.current = isAnswerLost(error);
      const isOutdated = hasErrorCode(error, EApiErrorCode.EntryImportStale) || isInDoubt.current;
      if (!isGone && !isOutdated) return;
      const refetchType = isGone ? 'none' : 'active';
      void queryClient.invalidateQueries({ queryKey: entryImportKeys.all, refetchType });
      void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all, refetchType });
    },
  };
};
