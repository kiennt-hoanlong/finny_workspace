import { BANK_DOCUMENT_MAX_BYTES } from '@finny/shared';

const startsWith = (bytes: Buffer, offset: number, signature: string | number[]): boolean => {
  const expected =
    typeof signature === 'string' ? Buffer.from(signature, 'latin1') : Buffer.from(signature);
  return (
    bytes.length >= offset + expected.length &&
    bytes.subarray(offset, offset + expected.length).equals(expected)
  );
};

/** HEIC and HEIF photos from phones: an ISO media box whose brand says so. */
const HEIF_BRANDS = ['heic', 'heix', 'mif1', 'msf1'];

/**
 * What a file is, read from its first bytes, never from its name or the type the browser claims:
 * a PDF or a photo (QT-44.2 f). `null` for anything else.
 */
export const detectDocumentType = (bytes: Buffer): string | null => {
  if (startsWith(bytes, 0, '%PDF-')) {
    return 'application/pdf';
  }
  if (startsWith(bytes, 0, [0xff, 0xd8, 0xff])) {
    return 'image/jpeg';
  }
  if (startsWith(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png';
  }
  if (startsWith(bytes, 0, 'RIFF') && startsWith(bytes, 8, 'WEBP')) {
    return 'image/webp';
  }
  if (startsWith(bytes, 4, 'ftyp') && HEIF_BRANDS.some((brand) => startsWith(bytes, 8, brand))) {
    return 'image/heic';
  }
  return null;
};

/** Đ2h: the content type of a valid bank document, `null` when it is not one. */
export const checkBankDocument = (bytes: Buffer, sizeBytes: number): string | null =>
  sizeBytes > BANK_DOCUMENT_MAX_BYTES ? null : detectDocumentType(bytes);
