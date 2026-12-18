import { useRef } from 'react';

import { EApiErrorCode } from '@finny/shared';
import {
  keepPreviousData,
  partialMatchKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode } from '@/lib';

import {
  cancelPayrollImport,
  createPayrollImport,
  deletePayrollImport,
  downloadPayrollImportFile,
  downloadPayrollImportTemplate,
  postPayrollImport,
} from './api';
import {
  payrollImportDetailOptions,
  payrollImportEntryListOptions,
  payrollImportKeys,
  payrollImportListOptions,
} from './queries';

import type { IPayrollImportEntryListQuery, IPayrollImportListQuery } from '@finny/shared';

import type { IPayrollImportUpload } from './types';

/** "Các lần nhập", newest first. The page on screen stays while the next one loads. */
export const usePayrollImportsQuery = (query: IPayrollImportListQuery) =>
  useQuery({ ...payrollImportListOptions(query), placeholderData: keepPreviousData });

/** One import: its file's totals, the employees it left out, who posted or cancelled it. */
export const usePayrollImportQuery = (id: string) => useQuery(payrollImportDetailOptions(id));

/**
 * "Bút toán của lần nhập", by page. The page on screen stays while the next one of the same
 * import loads; the entries of another import never stand in for it.
 */
export const usePayrollImportEntriesQuery = (id: string, query: IPayrollImportEntryListQuery) =>
  useQuery({
    ...payrollImportEntryListOptions(id, query),
    placeholderData: (previous, previousQuery) => {
      const isSameImport =
        previousQuery !== undefined &&
        partialMatchKey(previousQuery.queryKey, payrollImportKeys.detail(id));
      return isSameImport ? previous : undefined;
    },
  });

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
const usePayrollImportRefresh = () => {
  const queryClient = useQueryClient();
  const refresh = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: payrollImportKeys.all }),
      queryClient.invalidateQueries({ queryKey: journalEntryKeys.all }),
    ]);
  };
  const refreshWhenOutdated = (error: Error): void => {
    if (hasErrorCode(error, ...OUTDATED_CODES)) void refresh();
  };
  return { onSuccess: refresh, onError: refreshWhenOutdated };
};

/**
 * One key for one month and one file. Sent again after a timeout or a double click, the pair
 * answers with the import made the first time. Another month or another file goes under another
 * key, so that it is never answered with the import of the pair before it.
 */
const useImportKey = () => {
  const held = useRef<(IPayrollImportUpload & { key: string }) | null>(null);
  const takeKey = ({ salaryMonth, file }: IPayrollImportUpload): string => {
    const last = held.current;
    if (last?.salaryMonth === salaryMonth && last.file === file) return last.key;
    const key = crypto.randomUUID();
    held.current = { key, salaryMonth, file };
    return key;
  };
  const releaseKey = (): void => {
    held.current = null;
  };
  return { takeKey, releaseKey };
};

/**
 * "Nhập": takes in the file of a month. A refused file lists everything wrong with it at once:
 * `readPayrollFileIssues(error)`. The import it answers with is not posted yet.
 */
export const useCreatePayrollImportMutation = () => {
  const { takeKey, releaseKey } = useImportKey();
  const { onSuccess, onError } = usePayrollImportRefresh();
  return useMutation({
    mutationFn: async (upload: IPayrollImportUpload) =>
      createPayrollImport({ ...upload, idempotencyKey: takeKey(upload) }),
    onSuccess: async () => {
      releaseKey();
      await onSuccess();
    },
    onError,
  });
};

/**
 * "Ghi sổ lần nhập": every entry, or none. It can take a few seconds for a large file. A refusal
 * names each entry at fault: `readPayrollImportEntryIssues(error)`.
 */
export const usePostPayrollImportMutation = () =>
  useMutation({ mutationFn: postPayrollImport, ...usePayrollImportRefresh() });

/** "Hủy lần nhập", of a posted import, with a reason. */
export const useCancelPayrollImportMutation = () =>
  useMutation({ mutationFn: cancelPayrollImport, ...usePayrollImportRefresh() });

/**
 * "Xóa lần nhập", of an import not posted yet. The list is read again; the import itself is only
 * marked stale: read again while its page is still open, it would answer 404 before the page goes
 * back to the list. An import already gone, deleted elsewhere or by a try that ran out of time, is
 * treated the same way.
 */
export const useDeletePayrollImportMutation = () => {
  const queryClient = useQueryClient();
  const { onError: refreshWhenOutdated } = usePayrollImportRefresh();
  const forget = (id: string): void => {
    const queryKey = payrollImportKeys.detail(id);
    void queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
    void queryClient.invalidateQueries({ queryKey: payrollImportKeys.lists() });
    void queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
  };
  return useMutation({
    mutationFn: deletePayrollImport,
    onSuccess: (_data, { id }) => forget(id),
    onError: (error, { id }) => {
      if (hasErrorCode(error, EApiErrorCode.PayrollImportNotFound)) forget(id);
      else refreshWhenOutdated(error);
    },
  });
};

/** "Tải mẫu tệp": answers with the bytes, for the caller to save under a name (`saveBlob`). */
export const useDownloadPayrollTemplateMutation = () =>
  useMutation({ mutationFn: downloadPayrollImportTemplate });

/**
 * The file an import was made from, on a click. It holds what each person is paid: the bytes go
 * to the caller, which saves them under `fileName` of the import, and are not kept by the cache.
 */
export const useDownloadPayrollImportFileMutation = () =>
  useMutation({ mutationFn: downloadPayrollImportFile, gcTime: 0 });
