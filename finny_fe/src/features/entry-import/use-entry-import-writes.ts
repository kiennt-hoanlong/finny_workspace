import { useMutation } from '@tanstack/react-query';

import { useSessionQuery } from '@/features/auth';

import { cancelEntryImport, deleteEntryImport, postEntryImport } from './api';
import { readMovedImport, sendImportWrite } from './lost-write';
import { useEntryImportRefresh } from './use-entry-import-refresh';

import type { ICancelledEntryImport, IPostedEntryImport } from '@finny/shared';

import type {
  ICancelEntryImportVariables,
  IDeleteEntryImportVariables,
  IPostEntryImportVariables,
} from './types';

// Each calls `onAnswered` whatever is on screen by then, once what it changed is read again, and
// `onFailed` when it was refused: a page left while it waits still says what became of it.

type TOnFailed = (error: Error) => void;

/** "Ghi sổ lần nhập": every draft that can be posted. */
export const usePostEntryImportMutation = (
  onAnswered: (posted: IPostedEntryImport) => void,
  onFailed?: TOnFailed,
) => {
  const userId = useSessionQuery().data?.id;
  const { refresh, onError } = useEntryImportRefresh();
  return useMutation({
    mutationFn: async (variables: IPostEntryImportVariables): Promise<IPostedEntryImport> =>
      sendImportWrite(
        variables.id,
        async () => postEntryImport(variables),
        (found) => {
          const entryImport = readMovedImport(found, variables.version);
          const posting = entryImport?.lastPosting ?? null;
          const isOfUser = entryImport?.lastPostedBy?.id === userId;
          return entryImport && posting && isOfUser ? { entryImport, posting } : null;
        },
      ),
    onSuccess: async (posted) => {
      await refresh();
      onAnswered(posted);
    },
    onError: (error) => {
      onError(error);
      onFailed?.(error);
    },
  });
};

/** "Hủy lần nhập", with the reason. All of its entries in the books go, or none. */
export const useCancelEntryImportMutation = (
  onAnswered: (cancelled: ICancelledEntryImport) => void,
  onFailed?: TOnFailed,
) => {
  const userId = useSessionQuery().data?.id;
  const { refresh, onError } = useEntryImportRefresh();
  return useMutation({
    mutationFn: async (variables: ICancelEntryImportVariables): Promise<ICancelledEntryImport> =>
      sendImportWrite(
        variables.id,
        async () => cancelEntryImport(variables),
        (found) => {
          const entryImport = readMovedImport(found, variables.version);
          return entryImport?.cancelledBy?.id === userId && entryImport
            ? { entryImport, cancelledCount: variables.postedCount }
            : null;
        },
      ),
    onSuccess: async (cancelled) => {
      await refresh();
      onAnswered(cancelled);
    },
    onError: (error) => {
      onError(error);
      onFailed?.(error);
    },
  });
};

/**
 * "Xóa lần nhập". One that is not there when the answer was lost is what was asked for. The import
 * itself is not read again: its page would say that it is not there before it closes.
 */
export const useDeleteEntryImportMutation = (onAnswered: () => void, onFailed?: TOnFailed) => {
  const { refresh, onError } = useEntryImportRefresh();
  return useMutation({
    mutationFn: async (variables: IDeleteEntryImportVariables): Promise<true> =>
      sendImportWrite(
        variables.id,
        async (): Promise<true> => {
          await deleteEntryImport(variables);
          return true;
        },
        (found) => (found === 'deleted' ? true : null),
      ),
    onSuccess: async (_done, { id }) => {
      await refresh(id);
      onAnswered();
    },
    onError: (error) => {
      onError(error);
      onFailed?.(error);
    },
  });
};
