import { EApiErrorCode, IJournalIssue } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IPaidMonth } from './payroll-import-paid.rules';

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

  /** MSG-CHUNG-02. `mentions`: the entry number or '' for a draft, who, their role or '', when. */
  changed: (mentions: string[]): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryChanged,
      'Someone else changed the entry since it was read',
      { mentions },
    ),

  /** MSG-CHUNG-03: the caller did, in another tab. `mentions`: the number or '', when. */
  changedByYou: (mentions: string[]): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryChangedByYou,
      'The caller changed the entry elsewhere since it was read',
      { mentions },
    ),

  /** MSG-CHUNG-10. `mentions`: who deleted the draft, their role or '', when. */
  removed: (mentions: string[]): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryRemoved,
      'The draft was deleted since it was read',
      { mentions },
    ),

  /**
   * The key of a new entry has made one of another content, and there is no second one (UC 4.2, "Lưu
   * và ghi sổ" step 6). It is saved over by whoever names the version it is at.
   */
  alreadyMade: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryAlreadyMade,
      'This key has made an entry of another content: replacesVersion saves over it',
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

  /** Whoever would put a total in place of the lines hidden from them (`hasHiddenLines`). */
  linesHidden: (): AppException =>
    new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PermissionDenied,
      'The entry has lines you may not see',
    ),

  /** "Lập lại bút toán đúng" of the pay of somebody who has another for the month (UC 4.16, 2i). */
  paidAlready: ({ employeeCode, salaryMonth }: IPaidMonth): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryPaidAlready,
      'The employee has a payroll entry of the month already',
      { mentions: [employeeCode, salaryMonth] },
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

  /** A file or a revision the entry does not have (routes 3.6, 3.8 to 3.10). */
  partNotFound: (what: 'attachment' | 'revision'): AppException =>
    new AppException(HttpStatus.NOT_FOUND, EApiErrorCode.NotFound, `No such ${what} of the entry`),

  /** QT-21, QT-24.1, QT-25, QT-63 (route 3.1's blockers): every one at once, in `details`. */
  amendBlocked: (blockers: IJournalIssue[]): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.JournalEntryAmendBlocked,
      'The entry cannot be amended, cancelled or reversed now',
      { details: blockers },
    ),

  /** UC 4.5, 3b: saved as it was read, nothing to keep a revision of. */
  noChange: (): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.JournalEntryNoChange,
      'The amendment changes nothing',
    ),

  /** QT-11 f: a file of a numbered entry comes and goes only in an open period. `YYYY-MM`. */
  attachmentPeriodLocked: (month: string): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.AttachmentPeriodLocked,
      'The period of the entry is locked',
      { mentions: [month] },
    ),

  /** QT-11 f: a file of a numbered entry comes and goes with a reason. */
  attachmentReasonRequired: (): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.AttachmentReasonRequired,
      'A reason is required to change the files of a posted entry',
    ),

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

  /**
   * A reversal left as a draft before v0.4.0, when it was made first and posted next. No page asks
   * for it any more: such a draft is deleted, and its original reversed again.
   */
  reversalDraft: (): AppException =>
    new AppException(
      HttpStatus.BAD_REQUEST,
      EApiErrorCode.ValidationFailed,
      'The draft of a reversal can only be deleted: reverse the original entry again',
    ),

  /** A body that names what the entry cannot hold, for the reason given. */
  rejected: (reason: string): AppException =>
    new AppException(HttpStatus.BAD_REQUEST, EApiErrorCode.ValidationFailed, reason),
};
