import { BANK_DOCUMENT_MAX_BYTES } from '@finny/shared';
import { detectDocumentType } from '../../../storage/document-type';

/** Đ2h: the content type of a valid bank document, `null` when it is not one. */
export const checkBankDocument = (bytes: Buffer, sizeBytes: number): string | null =>
  sizeBytes > BANK_DOCUMENT_MAX_BYTES ? null : detectDocumentType(bytes);
