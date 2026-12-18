import { EApiErrorCode } from '@finny/shared';

import { apiClient, ApiError, hasErrorCode } from '@/lib';

import { STORED_FILE_FIELD, STORED_FILE_UPLOAD_TIMEOUT_MS } from './config';
import { storedFileSchema } from './schemas';

import type { IStoredFileRef } from '@finny/shared';

/**
 * Keeps a file in the store through the upload route of a module (`POST <module>/files`, FIN-13
 * model), as multipart/form-data, and answers its id. The form that takes it sends that id when
 * it is saved: only a file uploaded for that module, at the working company, is taken.
 */
export const uploadFile = async (path: string, file: File): Promise<IStoredFileRef> => {
  const body = new FormData();
  body.set(STORED_FILE_FIELD, file);
  return apiClient(path, storedFileSchema, {
    method: 'POST',
    body,
    timeoutMs: STORED_FILE_UPLOAD_TIMEOUT_MS,
  }).catch((error: unknown) => {
    // The store stops reading past 20 MB, before the name: the sentence names the file sent.
    if (hasErrorCode(error, EApiErrorCode.UploadFileTooLarge) && error.mentions.length === 0) {
      throw new ApiError(
        error.status,
        error.message,
        { code: error.code, mentions: [file.name] },
        error.requestId,
      );
    }
    throw error;
  });
};
