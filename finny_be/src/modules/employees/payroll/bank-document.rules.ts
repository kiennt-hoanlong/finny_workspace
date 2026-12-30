import {
  BANK_DOCUMENT_MAX_BYTES,
  BANK_DOCUMENT_TYPE_BY_EXTENSION,
  EApiErrorCode,
  readFileExtension,
} from '@finny/shared';
import { findDocumentRefusal } from '../../../storage/document-check';

export type TBankDocumentCheck = { contentType: string } | { refusal: EApiErrorCode };

/**
 * Đ2h: a bank document is a PDF, a JPG or a PNG of 20 MB at most, as its name says and as its
 * content shows: a file renamed to pass, cut short, or a PDF that asks for a password is refused
 * (MSG-CHUNG-27). Answers the content type to store, or the code of the refusal. Rejects when the
 * file could not be checked, which says nothing of the file.
 */
export const checkBankDocument = async (
  fileName: string,
  bytes: Buffer,
  sizeBytes: number,
): Promise<TBankDocumentCheck> => {
  if (sizeBytes > BANK_DOCUMENT_MAX_BYTES) {
    return { refusal: EApiErrorCode.UploadFileTooLarge };
  }
  const contentType = BANK_DOCUMENT_TYPE_BY_EXTENSION[readFileExtension(fileName) ?? ''];
  if (contentType === undefined) {
    return { refusal: EApiErrorCode.BankDocumentTypeInvalid };
  }
  return (await findDocumentRefusal(fileName, bytes)) === null
    ? { contentType }
    : { refusal: EApiErrorCode.BankDocumentInvalid };
};
