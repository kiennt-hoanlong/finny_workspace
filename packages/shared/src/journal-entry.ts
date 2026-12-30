/**
 * FIN-13: the words the backend and the frontend share about journal entries ("bút toán"). What the
 * routes take and answer is in `journal-entry-api.ts`.
 */
import type { IApiErrorDetail } from './api-response';

/** QT-19, QT-23, QT-28. A draft has no entry number; the other three keep theirs for good. */
export const EJournalEntryStatus = {
  Draft: 'DRAFT',
  Posted: 'POSTED',
  /** A reversal of it is posted. It stays in the books. */
  Reversed: 'REVERSED',
  Cancelled: 'CANCELLED',
} as const;

export type EJournalEntryStatus = (typeof EJournalEntryStatus)[keyof typeof EJournalEntryStatus];

/** QT-07. The last two are made from Release 3. */
export const EJournalEntryKind = {
  Normal: 'NORMAL',
  Reversal: 'REVERSAL',
  Closing: 'CLOSING',
  System: 'SYSTEM',
} as const;

export type EJournalEntryKind = (typeof EJournalEntryKind)[keyof typeof EJournalEntryKind];

/** Where an entry comes from. */
export const EJournalEntryOrigin = {
  /** "Bút toán lập tay": the rules on sensitive and blocked accounts are about these (QT-68). */
  Manual: 'MANUAL',
  /** One employee of a payroll file (QT-82). */
  PayrollImport: 'PAYROLL_IMPORT',
  /** A voucher of another module, from Release 1 (QT-18). */
  SourceDocument: 'SOURCE_DOCUMENT',
  /** A document of a file of the old MISA books (UC 4.17). */
  EntryImport: 'ENTRY_IMPORT',
} as const;

export type EJournalEntryOrigin = (typeof EJournalEntryOrigin)[keyof typeof EJournalEntryOrigin];

/** The two ways to type the lines (UC 4.2 step 4). A draft opens again the way it was typed. */
export const EJournalEntryInputMode = {
  /** "Từng dòng". */
  Line: 'LINE',
  /** "Cặp Nợ Có": the two lines of a pair share a `pairNo`. */
  Pair: 'PAIR',
} as const;

export type EJournalEntryInputMode =
  (typeof EJournalEntryInputMode)[keyof typeof EJournalEntryInputMode];

/** Why an entry was filled from another one (QT-77). */
export const EJournalEntryCopyKind = {
  Duplicate: 'DUPLICATE',
  /** "Lập lại bút toán đúng", after the first one was reversed or cancelled. */
  Redo: 'REDO',
} as const;

export type EJournalEntryCopyKind =
  (typeof EJournalEntryCopyKind)[keyof typeof EJournalEntryCopyKind];

/** Who gives the document number (QT-10 h). */
export const EDocumentNumberSource = {
  /** Given when the entry is posted; the form shows the number expected. */
  System: 'SYSTEM',
  /** Typed by the user: kept as it is, and the sequence does not move. */
  Manual: 'MANUAL',
} as const;

export type EDocumentNumberSource =
  (typeof EDocumentNumberSource)[keyof typeof EDocumentNumberSource];

/** The kind of rate a foreign-currency line is at. Any line takes any of them (UC 4.2 row 12). */
export const EExchangeRateType = {
  Actual: 'ACTUAL',
  Book: 'BOOK',
  Advance: 'ADVANCE',
  Contract: 'CONTRACT',
} as const;

export type EExchangeRateType = (typeof EExchangeRateType)[keyof typeof EExchangeRateType];

/** The side of a line (QT-04), and the side a balance is on. */
export const EEntrySide = {
  Debit: 'DEBIT',
  Credit: 'CREDIT',
} as const;

export type EEntrySide = (typeof EEntrySide)[keyof typeof EEntrySide];

/** A balance: how much, and on which side. */
export interface ISidedAmount {
  side: EEntrySide;
  /** In dong, never negative. */
  amount: number;
}

export const EJournalAttachmentPurpose = {
  Evidence: 'EVIDENCE',
  /** What a reversal is made on the ground of. Counts as an attached file too. */
  ReversalBasis: 'REVERSAL_BASIS',
} as const;

export type EJournalAttachmentPurpose =
  (typeof EJournalAttachmentPurpose)[keyof typeof EJournalAttachmentPurpose];

export const EJournalRevisionKind = {
  /** "Sửa thẳng" (QT-19). */
  Amend: 'AMEND',
  /** "Hủy" (QT-28). */
  Cancel: 'CANCEL',
} as const;

export type EJournalRevisionKind = (typeof EJournalRevisionKind)[keyof typeof EJournalRevisionKind];

/** How tightly an account holds entries made by hand (QT-68, declared in FIN-02). */
export const EManualEntryControl = {
  Free: 'FREE',
  /** "Nhạy cảm": the entry should have a file attached. */
  Sensitive: 'SENSITIVE',
  /** "Chặn": no line of an entry made by hand. */
  Blocked: 'BLOCKED',
} as const;

export type EManualEntryControl = (typeof EManualEntryControl)[keyof typeof EManualEntryControl];

/** What an account may ask a line to say (QT-12 to QT-15), as `LINE_DIMENSION_REQUIRED` names it. */
export const EJournalLineDimension = {
  Department: 'DEPARTMENT',
  Project: 'PROJECT',
  ProjectItem: 'PROJECT_ITEM',
  ExpenseItem: 'EXPENSE_ITEM',
  Employee: 'EMPLOYEE',
  ForeignAmount: 'FOREIGN_AMOUNT',
  RateType: 'RATE_TYPE',
} as const;

export type EJournalLineDimension =
  (typeof EJournalLineDimension)[keyof typeof EJournalLineDimension];

/** Why an account takes no line, the `reason` of `LINE_ACCOUNT_NOT_POSTABLE` (QT-14b). */
export const EAccountPostingBlock = {
  NotLeaf: 'NOT_LEAF',
  Inactive: 'INACTIVE',
  PostingLocked: 'POSTING_LOCKED',
} as const;

export type EAccountPostingBlock = (typeof EAccountPostingBlock)[keyof typeof EAccountPostingBlock];

/**
 * Everything that can be wrong with an entry that is saved, posted or amended. The check goes
 * through all of them and answers the whole list at once (UC 4.4), in `details` of the error. Any
 * `params.reference`, the code of what a line names, is `null` too for who may not see every line of
 * the entry (QT-59 d).
 */
export const EJournalIssueCode = {
  /** `params.period`, `YYYY-MM` like every `params.period` (chốt 6a A4). */
  PeriodNotOpen: 'PERIOD_NOT_OPEN',
  /** `params.date`: no fiscal period is declared for it. */
  PeriodNotFound: 'PERIOD_NOT_FOUND',
  /** `params.date`, `params.firstPeriod`. */
  PeriodBeforeFirst: 'PERIOD_BEFORE_FIRST',
  /**
   * UC 4.18, 4b: in the MISA version an entry stays in its period. `params.period`, `params.from`,
   * `params.to`: the days of that period.
   */
  PostingDateOutsidePeriod: 'POSTING_DATE_OUTSIDE_PERIOD',
  /** `params.difference`, in dong: "lệch 3.000.000". */
  EntryUnbalanced: 'ENTRY_UNBALANCED',
  EntryTooFewLines: 'ENTRY_TOO_FEW_LINES',
  /** Both sides, no side, zero or a negative amount. */
  LineAmountInvalid: 'LINE_AMOUNT_INVALID',
  /**
   * Bảng 4.2b rows 2 and 3 (BA-Q-090): `field`, `debit` or `credit`, has more digits than an amount
   * takes. `params.maxDigits`.
   */
  LineAmountTooLong: 'LINE_AMOUNT_TOO_LONG',
  /**
   * UC 4.2, 5a, in place of the one above: a foreign amount without its dong, so without a rate.
   * `params.accountCode`, `params.foreignAmount`, `params.currencyCode`.
   */
  LineDongMissing: 'LINE_DONG_MISSING',
  /** UC 4.2, 5d. `params.accountCode`: a foreign-currency cash account in an entry in dong. */
  LineForeignCashInDong: 'LINE_FOREIGN_CASH_IN_DONG',
  /** Bảng 4.2b row 10: too many digits before the decimals of `foreignAmount`. `params.maxDigits`. */
  LineForeignAmountTooLong: 'LINE_FOREIGN_AMOUNT_TOO_LONG',
  /** A pair that is not one debit and one credit of the same amount. */
  PairInvalid: 'PAIR_INVALID',
  /** `params.missing`: the fields, out of `documentTypeId`, `documentNumber`, `documentDate`. */
  DocumentInfoMissing: 'DOCUMENT_INFO_MISSING',
  /**
   * QT-09 c: used by an entry that shares a partner with this one, or one of the two names none.
   * `params.cycleKey`: the numbering cycle the number is already used in.
   */
  DocumentNumberDuplicate: 'DOCUMENT_NUMBER_DUPLICATE',
  /** QT-10 i. `params.lastIssuedNumber`: `null` when the sequence has given none yet. */
  DocumentNumberExceedsSequence: 'DOCUMENT_NUMBER_EXCEEDS_SEQUENCE',
  /** QT-10 g. `params.documentTypeName`, `params.cycleKey`, `params.lockedPeriod` (`YYYY-MM`). */
  DocumentSequenceClosed: 'DOCUMENT_SEQUENCE_CLOSED',
  /**
   * UC 4.2, 4e, in the general part: `field` is `documentTypeId` or `currencyCode`, no longer in
   * use. `params.reference`: its code, `null` for a document type that is not found.
   */
  EntryReferenceInactive: 'ENTRY_REFERENCE_INACTIVE',
  /** MSG-CHUNG-21, in the general part: `field` is `description`. `params.maxLength`. */
  EntryTextTooLong: 'ENTRY_TEXT_TOO_LONG',
  /**
   * UC 4.4, 6i: the entry corrects a material error of a year ("Sai sót trọng yếu năm 2027…") through
   * 4211, and the statements of that year are not issued. `params.fiscalYear`, such as 2027.
   */
  RestatedYearNotIssued: 'RESTATED_YEAR_NOT_ISSUED',
  /**
   * UC 4.16, 2i: "Lập lại bút toán đúng" of the pay of somebody who has another for the month, a draft
   * or an entry in the books. `params.employeeCode`: `null` when the caller may not see pay (QT-59 d);
   * `params.salaryMonth`, `YYYY-MM`. That other entry: `params.holderId`, `params.holderStatus`,
   * `params.holderNumber` (`null` of a draft), `params.holderDate`, its posting date.
   */
  EmployeePaidAlready: 'EMPLOYEE_PAID_ALREADY',
  /**
   * `params.accountCode`, `params.reason`: an `EAccountPostingBlock`. `params.substituteCode`: the
   * account below it to choose instead, `null` when there is none (MSG-CHUNG-54).
   */
  LineAccountNotPostable: 'LINE_ACCOUNT_NOT_POSTABLE',
  /** `params.accountCode`. Reversals and payroll imports are let through (QT-68). */
  LineAccountManualBlocked: 'LINE_ACCOUNT_MANUAL_BLOCKED',
  /** QT-12. */
  LinePartyRequired: 'LINE_PARTY_REQUIRED',
  /** QT-13. */
  LineFundSourceRequired: 'LINE_FUND_SOURCE_REQUIRED',
  /** QT-14a, QT-15. `params.dimension`: an `EJournalLineDimension`. */
  LineDimensionRequired: 'LINE_DIMENSION_REQUIRED',
  /**
   * UC 4.2, 4e: `field` names the fund source, item, project... that is no longer in use.
   * `params.reference`: its code, `null` for one that is not found at the company, and for the
   * department of someone's pay when the caller may not see it (QT-59 d).
   */
  LineReferenceInactive: 'LINE_REFERENCE_INACTIVE',
  /**
   * UC 4.2, 4f: the fund source is neither of the account of the line nor of one above it.
   * `params.reference`: its code; `params.accountCode`: the account of the line.
   */
  LineFundSourceOtherAccount: 'LINE_FUND_SOURCE_OTHER_ACCOUNT',
  /** QT-12 b. */
  LineEmployeeNotInCompany: 'LINE_EMPLOYEE_NOT_IN_COMPANY',
  /** FIN-02 4.15 3d (QT-40 b): `field` is `projectId`, an internal project. `params.reference`: its code. */
  ProjectWithoutCustomer: 'PROJECT_WITHOUT_CUSTOMER',
  LineDueDateBeforeDocumentDate: 'LINE_DUE_DATE_BEFORE_DOCUMENT_DATE',
  /** MSG-CHUNG-21, on a line: `field` is `description`. `params.maxLength`. */
  LineTextTooLong: 'LINE_TEXT_TOO_LONG',
  /** FIN-02 QT-37: no foreign-currency entry until the company has its default rate bank. */
  RateBankDefaultMissing: 'RATE_BANK_DEFAULT_MISSING',
  /**
   * UC 4.17, 5a: the file the entry comes from named something Finny could not take, and nobody has
   * answered for it since. In place of what is said of an empty box. `field`: the box; `params.mark`:
   * an `EEntryImportMarkCode`, whose own params are the others.
   */
  ImportMarkStanding: 'IMPORT_MARK_STANDING',
} as const;

export type EJournalIssueCode = (typeof EJournalIssueCode)[keyof typeof EJournalIssueCode];

/** Why a posted entry cannot be amended, cancelled or reversed (QT-21, QT-24.1, QT-25, QT-63). */
export const EJournalBlockerCode = {
  /** Never posted. One reversed or cancelled since is told as changed, not blocked. */
  StatusNotPosted: 'STATUS_NOT_POSTED',
  /** Only for reversing: a reversal is amended and cancelled, not turned around in its turn. */
  KindNotNormal: 'KIND_NOT_NORMAL',
  /**
   * Only for reversing: a reversal of it was left as a draft before v0.4.0, when it was made first
   * and posted next. No new one is; that draft is deleted before the entry is reversed again.
   * `params.reversalEntryId`: the draft, for the link to it.
   */
  PendingReversalDraft: 'PENDING_REVERSAL_DRAFT',
  /** `params.period`, `YYYY-MM` (UC 4.5, 1b). */
  PeriodLocked: 'PERIOD_LOCKED',
  /** `params.fiscalYear`, such as 2026 (UC 4.5, 1c). */
  FinancialStatementsIssued: 'FINANCIAL_STATEMENTS_ISSUED',
  /** Corrected on the voucher it comes from, from Release 1. */
  HasSourceDocument: 'HAS_SOURCE_DOCUMENT',
  /** Another module points at one of its lines, from Release 1. */
  LineReferenced: 'LINE_REFERENCED',
  /**
   * Only for cancelling a reversal: the number typed on its original was taken by another entry
   * while the original was reversed. `params.documentNumber`; `params.entryNumber`: the original;
   * `params.holderNumber`: the entry that has the number now.
   */
  OriginalNumberTaken: 'ORIGINAL_NUMBER_TAKEN',
  /**
   * Only for cancelling a reversal: its original is of a payroll import cancelled since, whose month
   * is there to be imported again. `params.entryNumber`: the original; `params.salaryMonth`,
   * `YYYY-MM`.
   */
  OriginalImportCancelled: 'ORIGINAL_IMPORT_CANCELLED',
  /**
   * The same of an original that is of an import of catch-up entries (UC 4.17, 7a).
   * `params.entryNumber`: the original; `params.fileName`: the file of the import.
   */
  OriginalEntryImportCancelled: 'ORIGINAL_ENTRY_IMPORT_CANCELLED',
  /**
   * Only for cancelling a reversal: its original is the pay of somebody who has another for the month
   * since, a draft or an entry in the books. `params.entryNumber`: the original;
   * `params.salaryMonth`, `YYYY-MM`; the other entry as in `EMPLOYEE_PAID_ALREADY`.
   */
  OriginalPaidAgain: 'ORIGINAL_PAID_AGAIN',
  /** UC 4.5 4c, at `postingDate`. `params.fiscalYear`: the year of the entry; `params.date`. */
  PostingDateOtherFiscalYear: 'POSTING_DATE_OTHER_FISCAL_YEAR',
  /**
   * UC 4.5 4d, at `documentDate`, or at `postingDate` of a reversal, which has one date for both.
   * `params.cycleKey`, such as `2027` or `2027-01`: the cycle the number was given in;
   * `params.date`; `params.documentNumber`.
   */
  DocumentDateOtherCycle: 'DOCUMENT_DATE_OTHER_CYCLE',
  /**
   * QT-24.1 d, UC 4.5 1f: no period of the year is open to post a reversal in.
   * `params.fiscalYear`, such as 2026; `params.lastPeriod`, `YYYY-MM`: the period to reopen.
   */
  ReversalYearHasNoOpenPeriod: 'REVERSAL_YEAR_HAS_NO_OPEN_PERIOD',
  /**
   * UC 4.5 1k, 4e: a reversal is dated its original or later, when it is made and when it is
   * amended. `params.originalDate`, `YYYY-MM-DD`.
   */
  ReversalDateBeforeOriginal: 'REVERSAL_DATE_BEFORE_ORIGINAL',
  /**
   * UC 4.5 1f: a reversal stays in the year of its original until the statements of that year are
   * issued. `params.fiscalYear`, such as 2026.
   */
  ReversalDateOtherFiscalYear: 'REVERSAL_DATE_OTHER_FISCAL_YEAR',
} as const;

export type EJournalBlockerCode = (typeof EJournalBlockerCode)[keyof typeof EJournalBlockerCode];

export const EJournalIssueSeverity = {
  /** Refuses the save or the posting that was asked for. */
  Error: 'ERROR',
  /** The draft is saved as it is; posting it will be refused. */
  Warning: 'WARNING',
} as const;

export type EJournalIssueSeverity =
  (typeof EJournalIssueSeverity)[keyof typeof EJournalIssueSeverity];

export type TJournalIssueParam = string | number | null | string[];

/** One thing wrong with an entry, placed where the form can point at it. */
export interface IJournalIssue extends IApiErrorDetail {
  code: EJournalIssueCode | EJournalBlockerCode;
  severity: EJournalIssueSeverity;
  lineNo?: number;
  pairNo?: number;
  side?: EEntrySide;
  /** The key of the field to correct, such as `fundSourceId`. */
  field?: string;
  /** When a whole payroll import is checked: the entry the issue is in. */
  entryId?: string;
  /** What the sentence quotes. The comment of each code names them. */
  params?: Record<string, TJournalIssueParam>;
}

/** What to tell the user about a save or a posting that went through. */
export const EJournalNoticeCode = {
  /**
   * `params.reasons`: each an `EMissingAttachmentReason`. `params.accountCodes`: the sensitive
   * accounts, when they are one of the reasons.
   */
  MissingAttachment: 'MISSING_ATTACHMENT',
  /** Someone took the number first. `params.expectedNumber`, `params.assignedNumber`. */
  DocumentNumberReassigned: 'DOCUMENT_NUMBER_REASSIGNED',
  /**
   * UC 4.4 5b: another partner's entry has the number typed, such as two suppliers who number their
   * invoices alike. `params.documentNumber`; `params.entryNumber`: the last one posted;
   * `params.cycleKey`.
   */
  DocumentNumberRepeated: 'DOCUMENT_NUMBER_REPEATED',
  /** The amount of a cash line that was split by hand changed: its indicator is automatic again. */
  CashFlowSplitReset: 'CASH_FLOW_SPLIT_RESET',
} as const;

export type EJournalNoticeCode = (typeof EJournalNoticeCode)[keyof typeof EJournalNoticeCode];

export interface IJournalNotice {
  code: EJournalNoticeCode;
  lineNo?: number;
  params?: Record<string, TJournalIssueParam>;
}

/** Why an entry needs a file (UC 4.4, 7a to 7c). */
export const EMissingAttachmentReason = {
  /** QT-11: the document type asks for the original. */
  DocumentType: 'DOCUMENT_TYPE',
  /** QT-68: made by hand, with a line on a sensitive account. */
  SensitiveAccount: 'SENSITIVE_ACCOUNT',
  /** QT-70: a contract rate. */
  ContractRate: 'CONTRACT_RATE',
} as const;

export type EMissingAttachmentReason =
  (typeof EMissingAttachmentReason)[keyof typeof EMissingAttachmentReason];

/** Bảng 4.2a row 5. */
export const DOCUMENT_NUMBER_MAX_LENGTH = 50;
/** "Diễn giải" of an entry (BA-Q-089). The one composed for a reversal is cut to it. */
export const JOURNAL_DESCRIPTION_MAX_LENGTH = 255;
/** "Diễn giải dòng", and the description of a pair, which its two lines take. */
export const JOURNAL_LINE_DESCRIPTION_MAX_LENGTH = 255;
/** "Lý do sửa" (UC 4.5). */
export const JOURNAL_AMEND_REASON_MAX_LENGTH = 1000;
/** The reason an entry is cancelled with (UC 4.5). */
export const JOURNAL_CANCEL_REASON_MAX_LENGTH = 1000;
/** "Căn cứ quy định" of a reversal (UC 4.5). */
export const JOURNAL_REVERSAL_BASIS_MAX_LENGTH = 1000;
/** Ours: the spec sets no limit to why a file is attached to a posted entry, or taken off it. */
export const JOURNAL_ATTACHMENT_REASON_MAX_LENGTH = 500;
export const JOURNAL_ATTACHMENT_NOTE_MAX_LENGTH = 500;

/** QT-04: an entry has at least two lines. */
export const JOURNAL_LINES_MIN = 2;
/** Ours: what one form and one transaction hold. */
export const JOURNAL_LINES_MAX = 500;
/**
 * The largest JSON body a write of `/journal-entries` takes: `JOURNAL_LINES_MAX` lines, each with
 * every id and its text at its longest in Vietnamese, come to about 0.7 MB. The rest lets a text
 * past its limit reach the check that says so.
 */
export const JOURNAL_ENTRY_MAX_BODY_BYTES = 2 * 1024 * 1024;

/** Bảng 4.2b rows 2 and 3 (BA-Q-090): an amount in dong is a whole number of at most 15 digits. */
export const JOURNAL_AMOUNT_MAX_DIGITS = 15;
/** The largest of them. A JSON number holds each exactly, though not every sum: see `sumDong`. */
export const JOURNAL_AMOUNT_MAX = 999_999_999_999_999;

/**
 * Amounts in dong added up without losing one: ten of the largest are past what a JavaScript number
 * holds, and an entry off by a dong would pass for a balanced one.
 */
export const sumDong = (amounts: readonly number[]): bigint =>
  amounts.reduce((total, amount) => total + BigInt(amount), 0n);

/** Bảng 4.2b row 10: the most digits of an amount in a foreign currency, its decimals aside. */
export const FOREIGN_AMOUNT_MAX_DIGITS = 15;
/** An amount in a foreign currency: a decimal string with at most two decimals (QT-15). */
export const FOREIGN_AMOUNT_PATTERN = /^\d{1,15}(\.\d{1,2})?$/;

/** The currency the books are kept in. */
export const ACCOUNTING_CURRENCY = 'VND';

/**
 * The header of a request that creates a record: the same key sent again answers with the record
 * made the first time, rather than making a second one.
 */
export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';
export const IDEMPOTENCY_KEY_MAX_LENGTH = 100;
