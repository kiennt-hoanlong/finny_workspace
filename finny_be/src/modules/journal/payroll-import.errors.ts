import {
  EApiErrorCode,
  IAccountingCatchUpRange,
  IJournalIssue,
  IPayrollFileIssue,
} from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException, IAppExceptionDetails } from '../../common/exceptions/app.exception';
import type { TXlsxRefusal } from '../../storage/workbook-refusal';

const conflict = (
  code: EApiErrorCode,
  message: string,
  details?: IAppExceptionDetails,
): AppException => new AppException(HttpStatus.CONFLICT, code, message, details);

const unprocessable = (
  code: EApiErrorCode,
  message: string,
  details?: IAppExceptionDetails,
): AppException => new AppException(HttpStatus.UNPROCESSABLE_ENTITY, code, message, details);

/** The refusals of the payroll imports (UC 4.16). */
export const payrollImportErrors = {
  /** Also for an import of another company: whether it exists there is not told (FIN-01 QT-08). */
  notFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.PayrollImportNotFound,
      'No such payroll import at the working company',
    ),

  /** MSG-CHUNG-10. `mentions`: the month, who deleted the import, their role or '', when. */
  removed: (mentions: string[]): AppException =>
    conflict(EApiErrorCode.PayrollImportRemoved, 'The import was deleted since it was read', {
      mentions,
    }),

  stale: (): AppException =>
    conflict(EApiErrorCode.PayrollImportStale, 'The import was changed since it was read'),

  notDraft: (): AppException =>
    conflict(EApiErrorCode.PayrollImportNotDraft, 'The import has no draft left for this'),

  notPosted: (): AppException =>
    conflict(EApiErrorCode.PayrollImportNotPosted, 'Only a posted import is cancelled'),

  /** 1b. */
  monthOutOfRange: (range: IAccountingCatchUpRange | null): AppException =>
    unprocessable(
      EApiErrorCode.PayrollImportMonthOutOfRange,
      'The salary month is not one to catch up on',
      { mentions: range === null ? [] : [range.from, range.to] },
    ),

  /** 2h: no fiscal year of the company has it. `month`: `YYYY-MM`. */
  monthWithoutPeriod: (month: string): AppException =>
    unprocessable(
      EApiErrorCode.PayrollImportMonthWithoutPeriod,
      'No period is declared for the salary month',
      { mentions: [month] },
    ),

  /** 2a, MSG-CHUNG-28 and 27: not an Excel file, or one that cannot be read. */
  fileRefused: (code: TXlsxRefusal, fileName: string): AppException =>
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
  fileInvalid: (issue: IPayrollFileIssue): AppException =>
    unprocessable(EApiErrorCode.PayrollImportFileInvalid, 'The payroll file cannot be imported', {
      details: [issue],
    }),

  /** 5a: no draft could be posted. Every issue of every one, each with its `entryId`. */
  postBlocked: (issues: IJournalIssue[]): AppException =>
    unprocessable(EApiErrorCode.PayrollImportPostBlocked, 'No draft of the import can be posted', {
      details: issues,
    }),

  /** 7c. */
  cancelBlocked: (blockers: IJournalIssue[]): AppException =>
    conflict(EApiErrorCode.PayrollImportCancelBlocked, 'The import cannot be cancelled now', {
      details: blockers,
    }),
};
