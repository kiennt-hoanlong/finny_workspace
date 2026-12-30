import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import {
  keepPreviousData,
  partialMatchKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { accountKeys } from '@/features/account';
import { journalEntryKeys } from '@/features/journal';
import { hasErrorCode, isAnswerLost, refreshAfterWrite } from '@/lib';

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
import { readPayrollAccountErrors } from './issues';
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
 * first time, and anything else sent under it is a request of its own. An account that was stopped
 * or divided since the dialog opened has the chart read again: its boxes offer what the refusal names.
 */
export const useCreatePayrollImportMutation = () => {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const queryClient = useQueryClient();
  const { onSuccess, onError } = usePayrollImportRefresh();
  return useMutation({
    mutationFn: async (upload: IPayrollImportUpload) =>
      createPayrollImport({ ...upload, idempotencyKey }),
    onSuccess,
    onError: (error) => {
      onError(error);
      const isChartOutdated = readPayrollAccountErrors(error).some(
        ({ code }) => code === EApiErrorCode.PayrollImportAccountUnusable,
      );
      if (isChartOutdated) void queryClient.invalidateQueries({ queryKey: accountKeys.all });
    },
  });
};

/** "Ghi sổ lần nhập": every draft that can be posted. It can take a few seconds for a large file. */
export const usePostPayrollImportMutation = () => {
  const { onSuccess, onError } = usePayrollImportRefresh();
  return useMutation({ mutationFn: postPayrollImport, onSuccess, onError });
};

/**
 * "Đã kiểm, bỏ dấu" on a row that has no department and may go without one. `onDone` runs once the
 * import is read again. It lives here, not in `mutate`: the list goes with its last row, and
 * TanStack drops the callbacks of `mutate` once the component that called it is gone. There is no
 * dialog to close: an answer that never came has the import read at once.
 */
export const useDismissPayrollMarkMutation = (onDone: (entryId: string) => void) => {
  const { onSuccess: refresh, onError: refreshWhenOutdated, readAgain } = usePayrollImportRefresh();
  return useMutation({
    mutationFn: dismissPayrollImportMark,
    onSuccess: async (_payrollImport, { entryId }) => {
      await refresh();
      onDone(entryId);
    },
    onError: (error) => {
      if (isAnswerLost(error)) readAgain();
      else refreshWhenOutdated(error);
    },
  });
};

/** "Hủy lần nhập", of a posted import, with a reason. */
export const useCancelPayrollImportMutation = () => {
  const { onSuccess, onError } = usePayrollImportRefresh();
  return useMutation({ mutationFn: cancelPayrollImport, onSuccess, onError });
};

/**
 * "Xóa lần nhập", of an import not posted yet. The list is read again; the import itself is only
 * marked stale: read again while its page is still open, it would answer 404 before the page goes
 * back to the list. One that is nowhere to be found is treated the same way.
 */
export const useDeletePayrollImportMutation = () => {
  const queryClient = useQueryClient();
  const { onError: refreshWhenOutdated, settle } = usePayrollImportRefresh();
  const forget = (id: string): void => {
    settle();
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
