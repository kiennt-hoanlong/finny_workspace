import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import {
  keepPreviousData,
  partialMatchKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, refreshAfterWrite } from '@/lib';

import {
  cancelPayrollImport,
  createPayrollImport,
  deletePayrollImport,
  dismissPayrollImportMark,
  downloadPayrollImportFile,
  downloadPayrollImportTemplate,
  getPayrollImportErrorRows,
  postPayrollImport,
} from './api';
import {
  payrollImportDetailOptions,
  payrollImportEntryListOptions,
  payrollImportKeys,
  payrollImportListOptions,
} from './queries';
import { usePayrollImportRefresh } from './use-payroll-import-refresh';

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

/**
 * "Nhập": takes in the file of a month. One key for as long as the dialog is open: the same month,
 * file and accounts sent again after a timeout or a double click answer with the import made the
 * first time, and anything else sent under it is a request of its own.
 */
export const useCreatePayrollImportMutation = () => {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  return useMutation({
    mutationFn: async (upload: IPayrollImportUpload) =>
      createPayrollImport({ ...upload, idempotencyKey }),
    ...usePayrollImportRefresh(),
  });
};

/** "Ghi sổ lần nhập": every draft that can be posted. It can take a few seconds for a large file. */
export const usePostPayrollImportMutation = () =>
  useMutation({ mutationFn: postPayrollImport, ...usePayrollImportRefresh() });

/**
 * "Đã kiểm, bỏ dấu" on a row that has no department and may go without one. `onDone` runs once the
 * import is read again. It lives here, not in `mutate`: the list goes with its last row, and
 * TanStack drops the callbacks of `mutate` once the component that called it is gone.
 */
export const useDismissPayrollMarkMutation = (onDone: (entryId: string) => void) => {
  const { onSuccess: refresh, onError } = usePayrollImportRefresh();
  return useMutation({
    mutationFn: dismissPayrollImportMark,
    onSuccess: async (_payrollImport, { entryId }) => {
      await refresh();
      onDone(entryId);
    },
    onError,
  });
};

/** "Hủy lần nhập", of a posted import, with a reason. */
export const useCancelPayrollImportMutation = () =>
  useMutation({ mutationFn: cancelPayrollImport, ...usePayrollImportRefresh() });

/**
 * "Xóa lần nhập", of an import not posted yet. The list is read again; the import itself is only
 * marked stale: read again while its page is still open, it would answer 404 before the page goes
 * back to the list. One that is nowhere to be found is treated the same way.
 */
export const useDeletePayrollImportMutation = () => {
  const queryClient = useQueryClient();
  const { onError: refreshWhenOutdated } = usePayrollImportRefresh();
  const forget = (id: string): void => {
    const own = [payrollImportKeys.lists(), journalEntryKeys.all];
    void refreshAfterWrite(queryClient, own, payrollImportKeys.detail(id));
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

// What the next two answer holds what each person is paid: it goes to the caller, on a click, and
// is not kept by the cache.

/** The file an import was made from, saved under `fileName` of the import. */
export const useDownloadPayrollImportFileMutation = () =>
  useMutation({ mutationFn: downloadPayrollImportFile, gcTime: 0 });

/** The rows of "Tải tệp lỗi". */
export const usePayrollImportErrorRowsMutation = () =>
  useMutation({ mutationFn: getPayrollImportErrorRows, gcTime: 0 });
