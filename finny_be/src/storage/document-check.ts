import {
  EApiErrorCode,
  hasDocumentExtension,
  hasWorkbookExtension,
  readFileExtension,
} from '@finny/shared';
import { isJpegWhole, isPdfWhole, isPngWhole } from './document-integrity';
import { detectDocumentType } from './document-type';
import { probePdf } from './pdf-probe';
import { isXlsWhole, isXlsxWhole } from './workbook-check';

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

const isWorkbookWhole = (fileName: string, bytes: Buffer): boolean =>
  readFileExtension(fileName) === 'xlsx' ? isXlsxWhole(bytes) : isXlsWhole(bytes);

export interface IDocumentCheckOptions {
  /** A workbook of Excel is a document too (FIN-13 UC 4.13, "Tệp đính kèm"). */
  takesWorkbooks?: boolean;
}

/**
 * Why a file is not taken where only a PDF or a photo is (FIN-02 mục 2.3 dòng 17): the end of its
 * name, then what it is, then whether it can be opened, without a password for a PDF. `null` when
 * it is taken. Rejects when a PDF could not be asked, which says nothing of the file.
 */
export const findDocumentRefusal = async (
  fileName: string,
  bytes: Buffer,
  { takesWorkbooks = false }: IDocumentCheckOptions = {},
): Promise<TDocumentRefusal | null> => {
  if (takesWorkbooks && hasWorkbookExtension(fileName)) {
    return isWorkbookWhole(fileName, bytes) ? null : EApiErrorCode.UploadFileInvalid;
  }
  if (!hasDocumentExtension(fileName)) {
    return EApiErrorCode.UploadFileTypeNotAllowed;
  }
  const type = detectDocumentType(bytes);
  const isAsNamed = type !== null && type === TYPE_BY_EXTENSION[readFileExtension(fileName) ?? ''];
  return isAsNamed && (await isReadable(type, bytes)) ? null : EApiErrorCode.UploadFileInvalid;
};
