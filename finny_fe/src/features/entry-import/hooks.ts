import {
  keepPreviousData,
  partialMatchKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { journalEntryKeys } from '@/features/journal';
import { isAnswerLost, refreshAfterWrite } from '@/lib';

import {
  checkEntryImportFile,
  createEntryImport,
  downloadEntryImportFile,
  downloadEntryImportTemplate,
  getEntryImportCheckErrorRows,
  getEntryImportErrorRows,
  reviewEntryImportCheck,
} from './api';
import {
  entryImportDetailOptions,
  entryImportEntryListOptions,
  entryImportIssueListOptions,
  entryImportKeys,
  entryImportListOptions,
  entryImportReviewOptions,
} from './queries';

import type {
  ICreateEntryImportInput,
  IEntryImportChoices,
  IEntryImportPageQuery,
  IMadeEntryImport,
} from '@finny/shared';
import type { QueryKey } from '@tanstack/react-query';

import type { TErrorFileSource } from './types';

/** "Các lần nhập", newest first. The page on screen stays while the next one loads. */
export const useEntryImportsQuery = (query: IEntryImportPageQuery) =>
  useQuery({ ...entryImportListOptions(query), placeholderData: keepPreviousData });

/** One import: its total, the documents left out and those merged into a draft that was there. */
export const useEntryImportQuery = (id: string) => useQuery(entryImportDetailOptions(id));

/** The page on screen of a list of an import stands in for the next one, never for another import. */
const isOfImport = (id: string, read: { queryKey: QueryKey } | undefined): boolean =>
  read !== undefined && partialMatchKey(read.queryKey, entryImportKeys.detail(id));

/** "Bút toán của lần nhập", by page. The page on screen stays while the next one loads. */
export const useEntryImportEntriesQuery = (id: string, query: IEntryImportPageQuery) =>
  useQuery({
    ...entryImportEntryListOptions(id, query),
    placeholderData: (previous, read) => (isOfImport(id, read) ? previous : undefined),
  });

/** What keeps the drafts of an import from being posted, by page, as its entries are. */
export const useEntryImportIssuesQuery = (id: string, query: IEntryImportPageQuery) =>
  useQuery({
    ...entryImportIssueListOptions(id, query),
    placeholderData: (previous, read) => (isOfImport(id, read) ? previous : undefined),
  });

/**
 * "Màn hình kiểm": what the file makes with the choices made. The last answer stays on screen while
 * a new choice is weighed, and when it could not be. `answered`: the choices that answer was given
 * for, whose query is held here, as nothing else shows it by then.
 */
export const useEntryImportReviewQuery = (
  input: ICreateEntryImportInput,
  answered: IEntryImportChoices,
) => {
  const query = useQuery({ ...entryImportReviewOptions(input), placeholderData: keepPreviousData });
  const last = useQuery({
    ...entryImportReviewOptions({ ...input, choices: answered }),
    enabled: false,
  });
  const { data = last.data, error, fetchStatus, refetch, isPlaceholderData } = query;
  const isLeftBehind = query.data === undefined && last.data !== undefined;
  /** The answer is to the choices before the last one. */
  const isBehind = isPlaceholderData || isLeftBehind;
  return { data, error, fetchStatus, refetch, isBehind };
};

/**
 * Reads the check on screen again once "Lập bút toán Nháp" was refused as out of date: a draft chosen
 * to take rows may take none any more. The import somebody else made of the file meanwhile is not
 * opened: the refusal is told first (3c).
 */
export const useReadReviewAgain = (input: ICreateEntryImportInput) => {
  const queryClient = useQueryClient();
  return async (): Promise<void> => {
    const found = await reviewEntryImportCheck(input).catch(() => null);
    if (found?.entryImportId === null) {
      queryClient.setQueryData(entryImportReviewOptions(input).queryKey, found);
    }
  };
};

/** "Nhập": keeps the file and answers the id of its check. Nothing is made of it yet. */
export const useCheckEntryImportFileMutation = () =>
  useMutation({ mutationFn: checkEntryImportFile });

/**
 * "Lập bút toán Nháp". `onMade` is called whatever is on screen by then: the drafts are made. One
 * whose answer never came may have made them, so the check is read again, never sent again: it says
 * which import was made of it.
 */
export const useCreateEntryImportMutation = (onMade: (made: IMadeEntryImport) => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEntryImport,
    onSuccess: async (made, { checkId }) => {
      const own = [entryImportKeys.lists(), journalEntryKeys.all];
      await refreshAfterWrite(queryClient, own, entryImportKeys.check(checkId));
      onMade(made);
    },
    onError: (error, { checkId }) => {
      if (!isAnswerLost(error)) return;
      void queryClient.invalidateQueries({ queryKey: entryImportKeys.check(checkId) });
    },
  });
};

/** "Tải mẫu tệp": answers with the bytes, for the caller to save under a name (`saveBlob`). */
export const useDownloadEntryTemplateMutation = () =>
  useMutation({ mutationFn: downloadEntryImportTemplate });

/**
 * The file an import was made from, on a click. It may say what people are paid: the bytes go to
 * the caller and are not kept by the cache.
 */
export const useDownloadEntryImportFileMutation = () =>
  useMutation({ mutationFn: downloadEntryImportFile, gcTime: 0 });

/** The rows of "Tải tệp lỗi", for the caller to make a workbook of. Not kept either. */
export const useErrorRowsMutation = () =>
  useMutation({
    mutationFn: async (source: TErrorFileSource) =>
      'importId' in source
        ? getEntryImportErrorRows(source.importId)
        : getEntryImportCheckErrorRows(source),
    gcTime: 0,
  });
