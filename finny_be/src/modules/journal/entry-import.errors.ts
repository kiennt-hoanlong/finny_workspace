import { EApiErrorCode, IEntryImportFileIssue, IJournalIssue } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/** The refusals of the imports of catch-up entries (UC 4.17). */
export const entryImportErrors = {
  /** MSG-CHUNG-28, 27: not an Excel file, or one that cannot be opened. */
  fileRefused: (
    code: typeof EApiErrorCode.UploadFileTypeNotAllowed | typeof EApiErrorCode.UploadFileInvalid,
    fileName: string,
  ): AppException =>
    new AppException(HttpStatus.BAD_REQUEST, code, 'The file is not taken here', {
      mentions: [fileName],
    }),

  /** Nothing is said of the file: it could not be looked at, and is to be sent again. */
  fileNotRead: (): AppException =>
    new AppException(
      HttpStatus.SERVICE_UNAVAILABLE,
      EApiErrorCode.UploadFileNotStored,
      'The file was not stored',
    ),

  /** 2a: a workbook that is not the template filled in. */
  fileInvalid: (issue: IEntryImportFileIssue): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.EntryImportFileInvalid,
      'The file cannot be imported',
      { details: [issue] },
    ),

  /** Also for a check of another company: whether it exists there is not told (FIN-01 QT-08). */
  checkNotFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.EntryImportCheckNotFound,
      'No such check of a file at the working company',
    ),

  /** Also for an import of another company, as for a check of one. */
  notFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.EntryImportNotFound,
      'No such import of entries at the working company',
    ),

  /** MSG-CHUNG-10. `mentions`: the file, who deleted the import, their role or '', when. */
  removed: (mentions: string[]): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.EntryImportRemoved,
      'The import was deleted since it was read',
      { mentions },
    ),

  /** 7c: one entry kept in the books keeps them all. */
  cancelBlocked: (fileName: string, blockers: IJournalIssue[]): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.EntryImportCancelBlocked,
      'An entry of the import cannot be cancelled now',
      { mentions: [fileName], details: blockers },
    ),

  /** MSG-CHUNG-04: somebody did it already, or changed what it is about. */
  stale: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.EntryImportStale,
      'Somebody else acted on the import, on a draft it adds to or on a number of its file since',
    ),
};
