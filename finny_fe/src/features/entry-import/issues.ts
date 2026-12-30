import { EApiErrorCode, EEntryImportFileIssueCode, ENTRY_IMPORT_MAX_ROWS } from '@finny/shared';

import { formatFindingParams } from '@/features/journal';
import { findWorkbookRefusal } from '@/features/stored-file';
import { hasErrorCode, isAnswerLost, isConnectionLost } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { entryImportFileIssueSchema } from './schemas';

import type { TFunction } from 'i18next';

/** A file of Excel before 2007, which is asked for in the newer format by name. */
const OLD_EXCEL_NAME = /\.xls$/i;

/** The sentence for a file of the wrong type. `fileName` is quoted by the caller. */
export const getWrongTypeKey = (fileName: string) =>
  OLD_EXCEL_NAME.test(fileName) ? 'file.oldExcel' : 'file.wrongType';

/** 2a: what is wrong with the file as a whole, out of `ENTRY_IMPORT_FILE_INVALID`. */
const formatFileIssue = (details: unknown[], t: TFunction<'entryImport'>): string => {
  const parsed = entryImportFileIssueSchema.safeParse(details[0]);
  if (!parsed.success) return t('file.unsafe');
  const { code, params } = parsed.data;
  const max =
    code === EEntryImportFileIssueCode.TooManyRows ? formatVnNumber(ENTRY_IMPORT_MAX_ROWS, 0) : '';
  return t(`file.issue.${code}`, { ...formatFindingParams(params), max });
};

/**
 * Why "Nhập" took no file in, said under the file (UC 4.17 bước 2, 2a); `null` for a refusal that
 * is not about the file, which the common sentences of the app then say.
 */
export const formatEntryFileProblem = (
  error: unknown,
  fileName: string,
  t: TFunction<'entryImport'>,
): string | null => {
  if (hasErrorCode(error, EApiErrorCode.EntryImportFileInvalid)) {
    return formatFileIssue(error.details, t);
  }
  if (hasErrorCode(error, EApiErrorCode.UploadFileTypeNotAllowed)) {
    return t(getWrongTypeKey(fileName), { fileName });
  }
  if (hasErrorCode(error, EApiErrorCode.UploadFileTooLarge))
    return t('file.tooLarge', { fileName });
  if (hasErrorCode(error, EApiErrorCode.UploadFileInvalid)) return t('file.unsafe');
  const workbookRefusal = findWorkbookRefusal(error);
  if (workbookRefusal) return t(`common:workbook.${workbookRefusal}`);
  // Nothing is made of a file yet: one whose answer came too late may be sent again.
  const isUploadFailed =
    hasErrorCode(error, EApiErrorCode.UploadFileNotStored) ||
    (isAnswerLost(error) && !isConnectionLost(error));
  return isUploadFailed ? t('file.notUploaded') : null;
};
