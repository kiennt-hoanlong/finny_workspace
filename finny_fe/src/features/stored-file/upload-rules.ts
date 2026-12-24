import { EApiErrorCode, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';

import { hasErrorCode } from '@/lib';

/**
 * An upload that got no answer. A class of its own: the save sent after it may lose the connection
 * too, and that is another sentence (MSG-CHUNG-34).
 */
export class UploadConnectionLostError extends Error {
  constructor(
    readonly file: File,
    cause: unknown,
  ) {
    super('The upload got no answer', { cause });
    this.name = 'UploadConnectionLostError';
  }
}

/** FIN-01 mục 6 dòng 4: a file is at most 20 MB; checked before it is sent. */
export const isFileTooLarge = (file: File): boolean => file.size > UPLOAD_FILE_MAX_BYTES;

export interface IUploadRefusal {
  kind: 'tooLarge' | 'notStored' | 'connectionLost';
  /** The file sent, for the sentence of a file too large. */
  fileName: string | null;
}

/** What the store refused, for the sentence of the form that sent the file; `null` otherwise. */
export const getUploadRefusal = (error: unknown): IUploadRefusal | null => {
  if (hasErrorCode(error, EApiErrorCode.UploadFileTooLarge)) {
    return { kind: 'tooLarge', fileName: error.mentions[0] ?? null };
  }
  if (hasErrorCode(error, EApiErrorCode.UploadFileNotStored)) {
    return { kind: 'notStored', fileName: null };
  }
  if (error instanceof UploadConnectionLostError) {
    return { kind: 'connectionLost', fileName: error.file.name };
  }
  return null;
};

/**
 * The file whose upload lost the connection: its field shows `UploadReload` while it holds it, and
 * the form no other sentence. `null` for any other failure.
 */
export const getLostFile = (error: unknown): File | null =>
  error instanceof UploadConnectionLostError ? error.file : null;
