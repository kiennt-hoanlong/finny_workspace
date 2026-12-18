import { EApiErrorCode, IJournalIssue } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/** The refusals of the routes of journal entries (api-catalogue section 4). */
export const journalEntryErrors = {
  /** Also for an entry of another company: whether it exists there is not told (FIN-01 QT-08). */
  notFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.JournalEntryNotFound,
      'No such journal entry at the working company',
    ),

  stale: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryStale,
      'The entry was saved by someone else since it was read',
    ),

  /** UC 4.4 exception 8b: "Bút toán đã được ghi sổ với số BT-…". */
  notDraft: (status: string, entryNumber: string | null): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryNotDraft,
      'The entry is no longer a draft',
      { mentions: [status, entryNumber ?? ''] },
    ),

  inPayrollImport: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryInPayrollImport,
      'A draft of a payroll import goes with its import',
    ),

  /** UC 4.2 step 9: every issue of severity ERROR, all at once. */
  invalid: (issues: IJournalIssue[]): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.JournalEntryInvalid,
      'The draft cannot be saved',
      { details: issues },
    ),

  /** UC 4.4 steps 3 to 6: every issue, all at once. */
  postBlocked: (issues: IJournalIssue[]): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.JournalEntryPostBlocked,
      'The entry cannot be posted',
      { details: issues },
    ),

  /** Api-catalogue section 0: a write on an inactive company. */
  companyInactive: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.CompanyInactive,
      'This company is inactive: it can only be looked at',
    ),

  /** QT-65, UC 4.4 exception 2c. */
  chiefAccountantMissing: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.ChiefAccountantMissing,
      'The company has no chief accountant declared',
    ),

  /** QT-02, UC 4.4 exception 3a. `month`: `YYYY-MM`. */
  periodLocked: (month: string): AppException =>
    new AppException(HttpStatus.CONFLICT, EApiErrorCode.PeriodLocked, 'The period is locked', {
      mentions: [month],
    }),

  attachmentFileNotAllowed: (): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.AttachmentFileNotAllowed,
      'Not a voucher file this caller uploaded at this company',
    ),

  /** A lock held too long by another write: nothing was saved (data-design 5.0). */
  ledgerBusy: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.LedgerBusy,
      'Another write to these entries is taking too long; nothing was saved',
    ),

  /** A body that names what the entry cannot hold, for the reason given. */
  rejected: (reason: string): AppException =>
    new AppException(HttpStatus.BAD_REQUEST, EApiErrorCode.ValidationFailed, reason),
};
