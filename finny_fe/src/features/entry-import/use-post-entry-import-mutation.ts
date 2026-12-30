import { useMutation } from '@tanstack/react-query';

import { useSessionQuery } from '@/features/auth';
import { isAnswerLost } from '@/lib';

import { getEntryImportById, postEntryImport } from './api';
import { useEntryImportRefresh } from './use-entry-import-refresh';

import type { IEntryImportDetail, IPostedEntryImport } from '@finny/shared';

import type { IPostEntryImportVariables } from './types';

/** `null` when it could not be read either. */
const readImport = async (id: string): Promise<IEntryImportDetail | null> => {
  try {
    return await getEntryImportById(id);
  } catch {
    // The posting is what failed, and is what the caller tells.
    return null;
  }
};

/**
 * What a posting did whose answer never came, read from the import: one version further, and last
 * posted by the same user, it was this one. `null` when nothing says that it went through.
 */
const findLostPosting = async (
  { id, version }: IPostEntryImportVariables,
  userId: string | undefined,
): Promise<IPostedEntryImport | null> => {
  const detail = await readImport(id);
  const posting = detail?.lastPosting ?? null;
  if (detail === null || posting === null) return null;
  const isOfUser = detail.lastPostedBy?.id === userId;
  return isOfUser && detail.version === version + 1 ? { entryImport: detail, posting } : null;
};

/**
 * "Ghi sổ lần nhập": every draft that can be posted. It is never sent again by itself: when no answer
 * comes in time, the import is read to find out what became of it. `onAnswered` is called whatever is
 * on screen by then, once the import is read again.
 */
export const usePostEntryImportMutation = (onAnswered: (posted: IPostedEntryImport) => void) => {
  const userId = useSessionQuery().data?.id;
  const { onSuccess: refresh, onError } = useEntryImportRefresh();
  return useMutation({
    mutationFn: async (variables: IPostEntryImportVariables) => {
      try {
        return await postEntryImport(variables);
      } catch (error) {
        const posted = isAnswerLost(error) ? await findLostPosting(variables, userId) : null;
        if (posted === null) throw error;
        return posted;
      }
    },
    onSuccess: async (posted) => {
      await refresh();
      onAnswered(posted);
    },
    onError,
  });
};
