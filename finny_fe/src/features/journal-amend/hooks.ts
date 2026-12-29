import { useRef } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { getErrorTextKey, hasErrorCode, isConnectionLost, refreshAfterWrite } from '@/lib';

import {
  amendJournalEntry,
  attachJournalFiles,
  cancelJournalEntry,
  detachJournalFile,
  reverseJournalEntry,
  updateJournalAttachment,
} from './api';
import {
  journalAmendCheckOptions,
  journalRevisionOptions,
  journalRevisionsOptions,
} from './queries';

import type { IAmendedJournalEntry } from '@finny/shared';

import type {
  IAmendCheckOptions,
  IJournalRevisionRef,
  IReverseJournalEntryVariables,
} from './types';

/**
 * "Sửa", "Hủy", "Ghi đảo": whether each may be done now, and why not. The buttons show by
 * `allowedActions` of the entry; a lock or a change by someone else comes from here, so a button
 * reads it again when pressed: `{ enabled: false }`, then `refetch()` (chốt 6a A3).
 */
export const useAmendCheckQuery = (
  id: string | null,
  { enabled = true, version }: IAmendCheckOptions = {},
) => useQuery({ ...journalAmendCheckOptions(id, version), enabled });

/** "Lịch sử sửa" of an entry, newest first. */
export const useJournalRevisionsQuery = (id: string | null) =>
  useQuery(journalRevisionsOptions(id));

/** "Xem bản chụp": the entry before and after one revision. */
export const useJournalRevisionQuery = (ref: IJournalRevisionRef | null) =>
  useQuery(journalRevisionOptions(ref));

/** No answer, or none in time: the write may have been carried out all the same. */
const isAnswerLost = (error: Error): boolean =>
  isConnectionLost(error) || getErrorTextKey(error) === 'error.timeout';

/**
 * Reads the entry, the journal, the books, the cash lines and the history again after a write: they
 * are all kept under `journalEntryKeys.all`. Then calls `onDone`, here and not in `mutate`, whose
 * callbacks TanStack drops once its component is gone. Also reads them after a write refused because
 * the entry is no longer what the page read: someone amended, cancelled or reversed it, or locked
 * its period; and after one that got no answer.
 */
const useAmendRefresh = <TSaved = unknown>(onDone?: (saved: TSaved) => void) => {
  const queryClient = useQueryClient();
  const refresh = async (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
  const refreshWhenOutdated = (error: Error): void => {
    const isOutdated = hasErrorCode(
      error,
      EApiErrorCode.JournalEntryChanged,
      EApiErrorCode.JournalEntryChangedByYou,
      EApiErrorCode.JournalEntryStale,
      EApiErrorCode.JournalEntryNotFound,
      EApiErrorCode.JournalEntryAmendBlocked,
      EApiErrorCode.AttachmentPeriodLocked,
    );
    if (isOutdated || isAnswerLost(error)) void refresh();
  };
  return {
    onSuccess: async (saved: TSaved): Promise<void> => {
      await refreshAfterWrite(queryClient, [journalEntryKeys.all]);
      onDone?.(saved);
    },
    onError: refreshWhenOutdated,
  };
};

/**
 * "Lưu thay đổi" of a posted entry. A refusal that lists what is wrong: `readJournalIssues(error)`;
 * `JOURNAL_ENTRY_NO_CHANGE` says nothing was changed.
 */
export const useAmendJournalEntryMutation = (onDone?: (amended: IAmendedJournalEntry) => void) =>
  useMutation({ mutationFn: amendJournalEntry, ...useAmendRefresh(onDone) });

export const useCancelJournalEntryMutation = () =>
  useMutation({ mutationFn: cancelJournalEntry, ...useAmendRefresh() });

/**
 * Holds one key per reversal asked for: pressed again after a timeout, the same reversal carries the
 * same key and is made once (chốt 6a A8). Another posting date or basis is another reversal.
 */
const useReversalKey = () => {
  const held = useRef<{ request: string; key: string } | null>(null);
  const keyOf = ({ id, input }: IReverseJournalEntryVariables): string => {
    const request = JSON.stringify([id, input]);
    if (held.current?.request !== request) held.current = { request, key: crypto.randomUUID() };
    return held.current.key;
  };
  const release = (): void => {
    held.current = null;
  };
  return { keyOf, release };
};

/** "Ghi đảo": it resolves with the reversal, posted. Refused, nothing was made (UC 4.5 5a). */
export const useReverseJournalEntryMutation = () => {
  const { keyOf, release } = useReversalKey();
  const { onSuccess, onError } = useAmendRefresh();
  return useMutation({
    mutationFn: async (variables: IReverseJournalEntryVariables) =>
      reverseJournalEntry({ ...variables, idempotencyKey: keyOf(variables) }),
    onSuccess: async (reversed) => {
      release();
      await onSuccess(reversed);
    },
    onError,
  });
};

/** Files kept with `useUploadJournalFileMutation` of `@/features/journal`, then attached here. */
export const useAttachJournalFilesMutation = () =>
  useMutation({ mutationFn: attachJournalFiles, ...useAmendRefresh() });

export const useDetachJournalFileMutation = () =>
  useMutation({ mutationFn: detachJournalFile, ...useAmendRefresh() });

export const useUpdateJournalAttachmentMutation = () =>
  useMutation({ mutationFn: updateJournalAttachment, ...useAmendRefresh() });
