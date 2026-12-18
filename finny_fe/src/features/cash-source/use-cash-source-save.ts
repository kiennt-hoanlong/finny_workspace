import { useMutation } from '@tanstack/react-query';

import { uploadFile } from '@/features/stored-file';

import { checkCashSource, updateCashSource } from './api';
import { toCashSourceInput } from './cash-source-view';
import { useRefreshCashSources } from './hooks';

import type {
  ECashSourceWarning,
  ICashSource,
  ICashSourceSaved,
  ICreateCashSourceInput,
} from '@finny/shared';

import type { ICashSourceFormValues } from './schemas';
import type { TCashSourceFormFile } from './types';

/** The id of the confirmation the form holds: a file just picked goes to the store first (3l, 3m). */
const resolveFileId = async (file: TCashSourceFormFile | null): Promise<string | null> => {
  if (file === null) return null;
  if (file instanceof File) return (await uploadFile(file)).id;
  return file.id;
};

/** What "Lưu" of the add form found: the body to send, and what to point out (3f, 3k). */
export interface ICheckedCashSource {
  input: ICreateCashSourceInput;
  warnings: ECashSourceWarning[];
}

/**
 * "Lưu" of "Thêm nguồn tiền" (bước 2, 3): the confirmation goes to the store, then every rule of
 * 3a to 3k is checked at once and nothing is saved. Passing, the send dialog opens.
 */
export const useCheckCashSourceMutation = (onChecked: (checked: ICheckedCashSource) => void) =>
  useMutation({
    mutationFn: async (values: ICashSourceFormValues): Promise<ICheckedCashSource> => {
      const fileId = await resolveFileId(values.confirmationFile);
      const input: ICreateCashSourceInput = {
        ...toCashSourceInput(values, fileId),
        code: values.code.trim(),
        custodianUserId: values.custodianUserId,
      };
      return { input, warnings: (await checkCashSource(input)).warnings };
    },
    onSuccess: onChecked,
  });

/** "Lưu" of "Sửa" (luồng sửa bước 1): saved at once; the CEO is told by the backend. */
export const useUpdateCashSourceMutation = (
  source: ICashSource,
  onSaved: (saved: ICashSourceSaved) => void,
) => {
  const refresh = useRefreshCashSources();
  return useMutation({
    mutationFn: async (values: ICashSourceFormValues) =>
      updateCashSource({
        id: source.id,
        input: toCashSourceInput(values, await resolveFileId(values.confirmationFile)),
      }),
    onSuccess: async (saved) => {
      await refresh();
      onSaved(saved);
    },
  });
};
