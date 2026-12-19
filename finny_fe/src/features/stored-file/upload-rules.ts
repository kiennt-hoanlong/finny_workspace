import { EApiErrorCode, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';

import { hasErrorCode } from '@/lib';

/** FIN-01 mục 6 dòng 4: a file is at most 20 MB; checked before it is sent. */
export const isFileTooLarge = (file: File): boolean => file.size > UPLOAD_FILE_MAX_BYTES;

export interface IUploadRefusal {
  kind: 'tooLarge' | 'notStored';
  /** The file the store refused, for the sentence of a file too large. */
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
  return null;
};
