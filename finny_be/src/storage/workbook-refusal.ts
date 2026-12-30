import { EApiErrorCode, readFileExtension } from '@finny/shared';
import { isPackageLocked, isXlsxWhole } from './workbook-check';
import type { TWorkbookFailure } from './workbook-reader';

/** Why an .xlsx file sent to be read is not: the last two only the reading itself can tell. */
export type TXlsxRefusal =
  | typeof EApiErrorCode.UploadFileTypeNotAllowed
  | typeof EApiErrorCode.UploadFileInvalid
  | typeof EApiErrorCode.UploadWorkbookLocked
  | typeof EApiErrorCode.UploadWorkbookUnreadable
  | typeof EApiErrorCode.UploadWorkbookTooHeavy;

/**
 * What the name and the bytes of a file say against reading it as an .xlsx workbook; `null` to go
 * on and read it. A password has a sentence of its own: the file is sound, and the person who sent
 * it can take the password off (1307-q4).
 */
export const findXlsxRefusal = (fileName: string, bytes: Buffer): TXlsxRefusal | null => {
  if (readFileExtension(fileName) !== 'xlsx') {
    return EApiErrorCode.UploadFileTypeNotAllowed;
  }
  if (isXlsxWhole(bytes)) {
    return null;
  }
  return isPackageLocked(bytes)
    ? EApiErrorCode.UploadWorkbookLocked
    : EApiErrorCode.UploadFileInvalid;
};

/** The refusal of a file that `findXlsxRefusal` let through and `readWorkbook` got no sheets of. */
export const READING_REFUSALS = {
  UNREADABLE: EApiErrorCode.UploadWorkbookUnreadable,
  TOO_HEAVY: EApiErrorCode.UploadWorkbookTooHeavy,
} as const satisfies Record<TWorkbookFailure, TXlsxRefusal>;
