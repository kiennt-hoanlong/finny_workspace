import { EApiErrorCode, hasDocumentExtension, readFileExtension } from '@finny/shared';
import { isJpegWhole, isPdfWhole, isPngWhole } from './document-integrity';
import { detectDocumentType } from './document-type';
import { probePdf } from './pdf-probe';

type TDocumentRefusal =
  typeof EApiErrorCode.UploadFileTypeNotAllowed | typeof EApiErrorCode.UploadFileInvalid;

/** What a file must be for the end of its name. */
const TYPE_BY_EXTENSION: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

const isReadable = async (type: string, bytes: Buffer): Promise<boolean> => {
  switch (type) {
    case 'application/pdf':
      return isPdfWhole(bytes) && (await probePdf(bytes)) === 'OPENED';
    case 'image/jpeg':
      return isJpegWhole(bytes);
    case 'image/png':
      return isPngWhole(bytes);
    default:
      return false;
  }
};

/**
 * Why a file is not taken where only a PDF or a photo is (FIN-02 mục 2.3 dòng 17): the end of its
 * name, then what it is, then whether it can be opened, without a password for a PDF. `null` when
 * it is taken. Rejects when a PDF could not be asked, which says nothing of the file.
 */
export const findDocumentRefusal = async (
  fileName: string,
  bytes: Buffer,
): Promise<TDocumentRefusal | null> => {
  if (!hasDocumentExtension(fileName)) {
    return EApiErrorCode.UploadFileTypeNotAllowed;
  }
  const type = detectDocumentType(bytes);
  const isAsNamed = type !== null && type === TYPE_BY_EXTENSION[readFileExtension(fileName) ?? ''];
  return isAsNamed && (await isReadable(type, bytes)) ? null : EApiErrorCode.UploadFileInvalid;
};
