import { EApiErrorCode, readFileExtension } from '@finny/shared';
import { isPackageLocked, isXlsxWhole } from './workbook-check';
import { IWorkbookSheet, readWorkbook, TWorkbookFailure } from './workbook-reader';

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

const READING_REFUSALS = {
  UNREADABLE: EApiErrorCode.UploadWorkbookUnreadable,
  TOO_HEAVY: EApiErrorCode.UploadWorkbookTooHeavy,
} as const satisfies Record<TWorkbookFailure, TXlsxRefusal>;

export type TSentWorkbook =
  { sheets: IWorkbookSheet[]; refusal: null } | { sheets: null; refusal: TXlsxRefusal };

/**
 * The sheets of a file just sent, or the code it is refused with. Rejects as `readWorkbook` does,
 * which says nothing of the file.
 */
export const readSentWorkbook = async (
  { fileName, bytes }: { fileName: string; bytes: Buffer },
  limits: Parameters<typeof readWorkbook>[1],
): Promise<TSentWorkbook> => {
  const refusal = findXlsxRefusal(fileName, bytes);
  if (refusal !== null) {
    return { sheets: null, refusal };
  }
  const reading = await readWorkbook(bytes, limits);
  return reading.sheets === null
    ? { sheets: null, refusal: READING_REFUSALS[reading.refusal] }
    : reading;
};
