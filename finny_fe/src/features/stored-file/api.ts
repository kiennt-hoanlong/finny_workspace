import { EApiErrorCode } from '@finny/shared';

import { apiClient, ApiError, hasErrorCode } from '@/lib';

import { STORED_FILE_FIELD, STORED_FILE_UPLOAD_TIMEOUT_MS, STORED_FILES_PATH } from './config';
import { storedFileSchema } from './schemas';

import type { IStoredFileRef } from '@finny/shared';

/**
 * Keeps a file in the store, as multipart/form-data, and answers its id. The form that takes it
 * sends that id when it is saved, and only then is the file attached and the permission checked.
 */
export const uploadFile = async (file: File): Promise<IStoredFileRef> => {
  const body = new FormData();
  body.set(STORED_FILE_FIELD, file);
  return apiClient(STORED_FILES_PATH, storedFileSchema, {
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
