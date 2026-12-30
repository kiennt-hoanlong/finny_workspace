import { EApiErrorCode } from '@finny/shared';

import { apiClient, ApiError, hasErrorCode, isConnectionLost } from '@/lib';

import { STORED_FILE_FIELD, STORED_FILE_UPLOAD_TIMEOUT_MS } from './config';
import { uploadedFileSchema } from './schemas';
import { isRefusedForItself, UploadConnectionLostError } from './upload-rules';

import type { IUploadedStoredFile } from '@finny/shared';
import type { z } from 'zod';

/** `uploadFile`, for a module that says more of the file kept: `schema` reads its answer. */
export const uploadFileAs = async <TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  file: File,
  headers?: Record<string, string>,
): Promise<z.output<TSchema>> => {
  const body = new FormData();
  body.set(STORED_FILE_FIELD, file);
  return apiClient(path, schema, {
    method: 'POST',
    body,
    headers,
    timeoutMs: STORED_FILE_UPLOAD_TIMEOUT_MS,
  }).catch((error: unknown) => {
    // The store stops reading past 20 MB, before the name: the sentence names the file sent. So
    // does a file refused for what it is, whose sentence shows under the field that holds it.
    if (
      (hasErrorCode(error, EApiErrorCode.UploadFileTooLarge) && error.mentions.length === 0) ||
      isRefusedForItself(error)
    ) {
      throw new ApiError(
        error.status,
        error.message,
        { code: error.code, mentions: [file.name] },
        error.requestId,
      );
    }
    if (isConnectionLost(error)) throw new UploadConnectionLostError(file, error);
    throw error;
  });
};

/**
 * Keeps a file in the store through the upload route of a module (FIN-13 model:
 * `POST <module>/attachments/upload`), as multipart/form-data, and answers its `storedFileId`. The
 * form that takes it sends that id when it is saved: only a file uploaded for that module, at the
 * working company, is taken.
 */
export const uploadFile = async (
  path: string,
  file: File,
  headers?: Record<string, string>,
): Promise<IUploadedStoredFile> => uploadFileAs(path, uploadedFileSchema, file, headers);
