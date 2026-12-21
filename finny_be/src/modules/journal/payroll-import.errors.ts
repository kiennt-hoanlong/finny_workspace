import {
  EApiErrorCode,
  EPayrollFileIssueCode,
  IAccountingCatchUpRange,
  IJournalIssue,
  IPayrollFileIssue,
} from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException, IAppExceptionDetails } from '../../common/exceptions/app.exception';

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

const fileInvalid = (issues: IPayrollFileIssue[]): AppException =>
  unprocessable(EApiErrorCode.PayrollImportFileInvalid, 'The payroll file cannot be imported', {
    details: issues,
  });

/** The refusals of the payroll imports (UC 4.16). */
export const payrollImportErrors = {
  /** Also for an import of another company: whether it exists there is not told (FIN-01 QT-08). */
  notFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.PayrollImportNotFound,
      'No such payroll import at the working company',
    ),

  stale: (): AppException =>
    conflict(EApiErrorCode.PayrollImportStale, 'The import was changed since it was read'),

  notDraft: (): AppException =>
    conflict(EApiErrorCode.PayrollImportNotDraft, 'The import is posted or cancelled already'),

  notPosted: (): AppException =>
    conflict(EApiErrorCode.PayrollImportNotPosted, 'Only a posted import is cancelled'),

  /** 1b. */
  monthOutOfRange: (range: IAccountingCatchUpRange | null): AppException =>
    unprocessable(
      EApiErrorCode.PayrollImportMonthOutOfRange,
      'The salary month is not one to catch up on',
      { mentions: range === null ? [] : [range.from, range.to] },
    ),

  /** 2i. */
  monthTaken: (importId: string): AppException =>
    conflict(
      EApiErrorCode.PayrollImportMonthTaken,
      'The salary month has an import in force already',
      { mentions: [importId] },
    ),

  /** 2b to 2k: everything wrong with the file. */
  fileInvalid,

  /** 2a. */
  templateMismatch: (): AppException =>
    fileInvalid([{ code: EPayrollFileIssueCode.TemplateMismatch }]),

  /** FIN-02 loads these accounts for everyone: without them nothing in the file can be corrected. */
  accountsMissing: (codes: readonly string[]): AppException =>
    conflict(
      EApiErrorCode.Conflict,
      `The chart of accounts of the company has no account ${codes.join(', ')}`,
    ),

  /** 5a: every issue of every entry, each with its `entryId`. */
  postBlocked: (issues: IJournalIssue[]): AppException =>
    unprocessable(EApiErrorCode.PayrollImportPostBlocked, 'The import cannot be posted', {
      details: issues,
    }),

  /** 7a. */
  cancelBlocked: (blockers: IJournalIssue[]): AppException =>
    conflict(EApiErrorCode.PayrollImportCancelBlocked, 'The import cannot be cancelled now', {
      details: blockers,
    }),
};
