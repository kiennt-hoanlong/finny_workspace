import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, refreshAfterWrite } from '@/lib';

import { editMisaEntry, keepMisaEntry, takeOriginalEntry } from './api';
import { misaEntryHistoryOptions, misaEntryKeys, misaEntryOptions } from './queries';

import type { IMisaEntryDetail, IMisaEntryTaken } from '@finny/shared';

/** An entry of the books in their MISA version (UC 4.18 bước 2). */
export const useMisaEntryQuery = (id: string) => useQuery(misaEntryOptions(id));

export const useMisaEntryHistoryQuery = (id: string) => useQuery(misaEntryHistoryOptions(id));

/** The entry is no longer what the page read: it is read again. */
const isOutdated = (error: Error): boolean =>
  hasErrorCode(
    error,
    EApiErrorCode.MisaEntryChanged,
    EApiErrorCode.MisaEntryChangedByYou,
    EApiErrorCode.MisaEntryHandled,
    EApiErrorCode.MisaEntryNeedsReview,
    EApiErrorCode.MisaEntryNotFound,
  );

/**
 * A write on an entry of the MISA version, then the entries read again before `onDone` runs. It
 * lives here, not in `mutate`: TanStack drops the callbacks of `mutate` once its component is gone,
 * and a page left while it saves still says that it is done (FIN-01 mục 6 dòng 19 g). `hasLeft`:
 * the entry is no longer in the MISA version, so nothing of it is read again.
 */
const useMisaEntryWrite = <TVariables extends { id: string }, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onDone: (data: TData) => void,
  hasLeft?: (data: TData) => boolean,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (data, { id }) => {
      const gone = hasLeft?.(data) ? misaEntryKeys.entry(id) : undefined;
      await refreshAfterWrite(queryClient, [journalEntryKeys.all], gone);
      onDone(data);
    },
    onError: (error) => {
      if (!isOutdated(error)) return;
      void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
    },
  });
};

/**
 * "Lưu" of "Sửa bút toán … ở version MISA". A refusal that lists what is wrong:
 * `readJournalIssues(error)`.
 */
export const useEditMisaEntryMutation = (onDone: (saved: IMisaEntryDetail) => void) =>
  useMisaEntryWrite(editMisaEntry, onDone);

export const useKeepMisaEntryMutation = (onDone: (kept: IMisaEntryDetail) => void) =>
  useMisaEntryWrite(keepMisaEntry, onDone);

/** `detail: null`: the entry left the MISA version. */
export const useTakeOriginalEntryMutation = (onDone: (taken: IMisaEntryTaken) => void) =>
  useMisaEntryWrite(takeOriginalEntry, onDone, ({ detail }) => detail === null);
