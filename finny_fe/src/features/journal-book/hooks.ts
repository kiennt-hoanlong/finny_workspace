import { useRef } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, saveBlob } from '@/lib';

import { checkMisaExport, createMisaExport, downloadMisaExportFile } from './api';
import {
  generalJournalOptions,
  journalEntryHistoryOptions,
  journalEntryListOptions,
  ledgerIntegrityOptions,
  misaExportListOptions,
} from './queries';

import type {
  IGeneralJournalQuery,
  IJournalEntryListQuery,
  IMisaExportInput,
  IMisaExportListQuery,
} from '@finny/shared';

import type { TMisaExportFileRef } from './types';

/**
 * "Sổ Nhật ký chung". The page on screen stays while the next one loads, or while a filter changes.
 * `meta` holds the totals, the days shown, and what the page offers besides the table.
 */
export const useGeneralJournalQuery = (query: IGeneralJournalQuery) =>
  useQuery({ ...generalJournalOptions(query), placeholderData: keepPreviousData });

/** The tab "Bút toán nháp và đã hủy". */
export const useJournalEntryListQuery = (query: IJournalEntryListQuery) =>
  useQuery({ ...journalEntryListOptions(query), placeholderData: keepPreviousData });

/** "Lịch sử thay đổi" of the entry of a detail page, newest first. */
export const useJournalEntryHistoryQuery = (id: string) => useQuery(journalEntryHistoryOptions(id));

/** The exports already made, for "Các lần đã xuất sang MISA". */
export const useMisaExportListQuery = (query: IMisaExportListQuery) =>
  useQuery({ ...misaExportListOptions(query), placeholderData: keepPreviousData });

/** For the notice above every book: `data.openIncidents` is empty when the books are sound. */
export const useLedgerIntegrityQuery = () => useQuery(ledgerIntegrityOptions());

/**
 * Asked when the user presses "Xuất": `data.blockers` says why the period cannot be exported,
 * `data.notices` what to ask the user first. Nothing is made, hence nothing to read again.
 */
export const useMisaExportCheckMutation = () => useMutation({ mutationFn: checkMisaExport });

/**
 * One key for each period and choice asked for, until that export is made: sent again after a
 * timeout, it answers with the export made the first time rather than making a second one.
 */
const useExportKey = () => {
  const held = useRef<{ request: string; key: string } | null>(null);
  const keyOf = ({ periodId, onlyNew }: IMisaExportInput): string => {
    const request = JSON.stringify([periodId, onlyNew]);
    if (held.current?.request !== request) held.current = { request, key: crypto.randomUUID() };
    return held.current.key;
  };
  const release = (): void => {
    held.current = null;
  };
  return { keyOf, release };
};

/**
 * "Xuất sang MISA": makes the export of a period. It resolves with the export: `lineCount` and
 * `fileName` for the toast, and what `useDownloadMisaExportMutation` takes to save its file. The
 * marks "Cần xuất lại" are read again, on the journal and on the pages of the entries; so are the
 * books when the export is refused because someone changed them meanwhile.
 */
export const useCreateMisaExportMutation = () => {
  const queryClient = useQueryClient();
  const { keyOf, release } = useExportKey();
  // Not awaited: the file is fetched next, and should not wait for the lists.
  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
  };
  return useMutation({
    mutationFn: async (input: IMisaExportInput) =>
      createMisaExport({ idempotencyKey: keyOf(input), input }),
    onSuccess: () => {
      release();
      refresh();
    },
    onError: (error) => {
      if (hasErrorCode(error, EApiErrorCode.MisaExportStale)) refresh();
    },
  });
};

/**
 * Saves the file of an export to the downloads of the browser: right after it is made, or later
 * from the list of exports. The export stays made when its file does not arrive: ask again.
 */
export const useDownloadMisaExportMutation = () =>
  useMutation({
    mutationFn: async ({ id, fileName }: TMisaExportFileRef): Promise<void> =>
      saveBlob(await downloadMisaExportFile(id), fileName),
  });
