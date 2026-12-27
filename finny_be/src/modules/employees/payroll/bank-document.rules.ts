import {
  BANK_DOCUMENT_MAX_BYTES,
  BANK_DOCUMENT_TYPE_BY_EXTENSION,
  EApiErrorCode,
} from '@finny/shared';
import { detectDocumentType } from '../../../storage/document-type';

export type TBankDocumentCheck = { contentType: string } | { refusal: EApiErrorCode };

const extensionOf = (fileName: string): string =>
  fileName.includes('.') ? (fileName.split('.').pop() ?? '').toLowerCase() : '';

/**
 * Đ2h: a bank document is a PDF, a JPG or a PNG of 20 MB at most. The name says which, and the
 * first bytes must agree: a file renamed to pass is refused (MSG-CHUNG-27). Answers the content
 * type to store, or the code of the refusal.
 */
export const checkBankDocument = (
  fileName: string,
  bytes: Buffer,
  sizeBytes: number,
): TBankDocumentCheck => {
  if (sizeBytes > BANK_DOCUMENT_MAX_BYTES) {
    return { refusal: EApiErrorCode.UploadFileTooLarge };
  }
  const expected = BANK_DOCUMENT_TYPE_BY_EXTENSION[extensionOf(fileName)];
  if (expected === undefined) {
    return { refusal: EApiErrorCode.BankDocumentTypeInvalid };
  }
  return detectDocumentType(bytes) === expected
    ? { contentType: expected }
    : { refusal: EApiErrorCode.BankDocumentInvalid };
};
