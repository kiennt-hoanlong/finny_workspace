import {
  EApiErrorCode,
  hasDocumentExtension,
  hasWorkbookExtension,
  UPLOAD_FILE_MAX_BYTES,
} from '@finny/shared';

import { hasErrorCode } from '@/lib';

import type { ApiError } from '@/lib';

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

/** FIN-02 mục 2.3 dòng 17: a document is a PDF or a photo, by its name; checked before it is sent. */
export const isDocumentFile = (file: File): boolean => hasDocumentExtension(file.name);

/** FIN-13 UC 4.13, "Tệp đính kèm": a document, or a workbook of Excel. */
export const isDocumentOrWorkbookFile = (file: File): boolean =>
  isDocumentFile(file) || hasWorkbookExtension(file.name);

/** The backend read the file and does not take it (MSG-CHUNG-27, 28): another one is needed. */
export const isRefusedForItself = (error: unknown): error is ApiError =>
  hasErrorCode(error, EApiErrorCode.UploadFileTypeNotAllowed, EApiErrorCode.UploadFileInvalid);

/** The code to say under the field that holds the file refused; `null` once it holds another. */
export const findFileRefusal = (error: unknown, held: unknown): EApiErrorCode | null =>
  isRefusedForItself(error) && held instanceof File && error.mentions[0] === held.name
    ? error.code
    : null;

/** A sound workbook the backend cannot read: what to do about it is told apart (1307-q4). */
const WORKBOOK_REFUSALS = [
  EApiErrorCode.UploadWorkbookUnreadable,
  EApiErrorCode.UploadWorkbookTooHeavy,
  EApiErrorCode.UploadWorkbookLocked,
] as const;

/** The code whose sentence is in `workbook` of `common`; `null` for any other failure. */
export const findWorkbookRefusal = (error: unknown): (typeof WORKBOOK_REFUSALS)[number] | null =>
  WORKBOOK_REFUSALS.find((code) => hasErrorCode(error, code)) ?? null;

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
