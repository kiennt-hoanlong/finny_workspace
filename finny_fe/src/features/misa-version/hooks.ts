import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, refreshAfterWrite } from '@/lib';

import { editMisaEntry, getMisaEntry, keepMisaEntry, takeOriginalEntry } from './api';
import { misaEntryHistoryOptions, misaEntryKeys, misaEntryOptions } from './queries';

import type { IMisaEntryDetail, IMisaEntryTaken } from '@finny/shared';

/** An entry of the books in their MISA version (UC 4.18 bước 2). */
export const useMisaEntryQuery = (id: string) => useQuery(misaEntryOptions(id));

export const useMisaEntryHistoryQuery = (id: string) => useQuery(misaEntryHistoryOptions(id));

/** The entry is no longer what the page read. */
const isOutdated = (error: Error): boolean =>
  hasErrorCode(
    error,
    EApiErrorCode.MisaEntryChanged,
    EApiErrorCode.MisaEntryChangedByYou,
    EApiErrorCode.MisaEntryHandled,
    EApiErrorCode.MisaEntryNeedsReview,
    EApiErrorCode.MisaEntryNotFound,
  );

/** Whether the MISA version has the entry no more. A read that fails otherwise says nothing of it. */
const isOutOfVersion = async (id: string): Promise<boolean> => {
  try {
    await getMisaEntry(id);
    return false;
  } catch (error) {
    return hasErrorCode(error, EApiErrorCode.MisaEntryNotFound);
  }
};

/**
 * What follows a write. The hooks take these, `mutate` does not: TanStack drops the callbacks of
 * `mutate` once its component is gone, and a page left while it writes still says how it ended
 * (FIN-01 mục 6 dòng 19 g).
 */
interface IMisaEntryWriteEvents<TData> {
  /** Once the entries are read again. */
  onDone: (data: TData) => void;
  onFailed?: (error: Error) => void;
  /** After a refusal: the entry has left the MISA version since the page read it. */
  onGone?: () => void;
}

interface IMisaEntryWrite<TVariables, TData> extends IMisaEntryWriteEvents<TData> {
  mutationFn: (variables: TVariables) => Promise<TData>;
  /** The write took the entry out of the MISA version. */
  hasLeft?: (data: TData) => boolean;
}

/**
 * A write on an entry of the MISA version, then the entries read again: also after a refusal that
 * says the page is behind. An entry out of the MISA version is not: its page would answer that there
 * is no such entry, over the sentence of the write.
 */
const useMisaEntryWrite = <TVariables extends { id: string }, TData>({
  mutationFn,
  hasLeft,
  onDone,
  onFailed,
  onGone,
}: IMisaEntryWrite<TVariables, TData>) => {
  const queryClient = useQueryClient();
  const readAgain = async (id: string, isGone: boolean): Promise<void> =>
    refreshAfterWrite(
      queryClient,
      [journalEntryKeys.all],
      isGone ? misaEntryKeys.entry(id) : undefined,
    );
  const readAfterRefusal = async (id: string): Promise<void> => {
    const isGone = await isOutOfVersion(id);
    await readAgain(id, isGone);
    if (isGone) onGone?.();
  };

  return useMutation({
    mutationFn,
    onSuccess: async (data, { id }) => {
      await readAgain(id, hasLeft?.(data) ?? false);
      onDone(data);
    },
    onError: (error, { id }) => {
      onFailed?.(error);
      if (isOutdated(error)) void readAfterRefusal(id);
    },
  });
};

/**
 * "Lưu" of "Sửa bút toán … ở version MISA". A refusal that lists what is wrong:
 * `readJournalIssues(error)`.
 */
export const useEditMisaEntryMutation = (events: IMisaEntryWriteEvents<IMisaEntryDetail>) =>
  useMisaEntryWrite({ ...events, mutationFn: editMisaEntry });

export const useKeepMisaEntryMutation = (events: IMisaEntryWriteEvents<IMisaEntryDetail>) =>
  useMisaEntryWrite({ ...events, mutationFn: keepMisaEntry });

/** `detail: null`: the entry left the MISA version. */
export const useTakeOriginalEntryMutation = (events: IMisaEntryWriteEvents<IMisaEntryTaken>) =>
  useMisaEntryWrite({
    ...events,
    mutationFn: takeOriginalEntry,
    hasLeft: ({ detail }) => detail === null,
  });
