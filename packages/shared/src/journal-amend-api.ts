/**
 * FIN-13 UC 4.5: what the routes that correct a posted entry take and answer: "Sửa" (amend in
 * place, QT-19), "Hủy" (QT-28), "Ghi đảo" (QT-21, QT-23), the history of amendments (QT-29) and
 * the files of a posted entry (QT-11 f). Amounts in dong are whole numbers; a day is `YYYY-MM-DD`,
 * a moment an ISO 8601 string.
 *
 * Every correction sends the `version` of the entry it read. An entry changed since is refused
 * before anything else is said of it, with `JOURNAL_ENTRY_CHANGED` or
 * `JOURNAL_ENTRY_CHANGED_BY_YOU` (UC 4.5 4b), and so is one already reversed or cancelled.
 */
import type {
  EJournalRevisionKind,
  EMissingAttachmentReason,
  IJournalIssue,
  IJournalNotice,
} from './journal-entry';
import type {
  IJournalAttachment,
  IJournalAttachmentInput,
  IJournalEntry,
  IJournalEntryInput,
  IJournalPostResult,
} from './journal-entry-api';
import type { IJournalEntryDetail } from './journal-entry-detail';
import type { ILedgerDayRange } from './ledger-api';
import type { IUserRef } from './user';

/** Whether one of the three corrections may be made now, and why it may not. */
export interface IAmendCheckItem {
  allowed: boolean;
  /**
   * Empty when `allowed`, else the one reason the page says, in the box "Chưa sửa được bút toán"
   * (design 1475:219531): the first in the order of UC 4.5 (1b, then 1c). Its code is an
   * `EJournalBlockerCode`, with the `params` the comment of that code names.
   */
  blockers: IJournalIssue[];
}

/** The query of route 3.1. */
export interface IJournalAmendCheckQuery {
  /** Of the entry as the page read it: when it changed since, the answer is that refusal. */
  version?: number;
}

/**
 * `GET /journal-entries/:id/amend-check` (route 3.1, chốt 6a A3). Asked again each time one of the
 * three buttons is pressed, since a period may have been locked meanwhile: the buttons show by
 * `allowedActions` of the entry, which leaves locks out (chốt 0, rule 9).
 */
export interface IJournalAmendCheck {
  amend: IAmendCheckItem;
  cancel: IAmendCheckItem;
  reverse: IAmendCheckItem;
  /**
   * The posting dates an amendment may take (QT-63 a): the open periods of the same fiscal year.
   * `null` when `amend` is not allowed.
   */
  amendPostingDateRange: ILedgerDayRange | null;
  /**
   * The posting dates a reversal may take: the open periods QT-24.1 leaves it, from the date of the
   * original on (UC 4.5 1k). `null` when not allowed.
   */
  reversalPostingDateRange: ILedgerDayRange | null;
  /**
   * Always ''. Only for a page opened before v0.4.0, which refuses an answer without it: the
   * release after can leave it out.
   */
  reversalDescription?: string;
}

/**
 * What an amendment may change (chốt 6a A5): everything the draft form holds but the document
 * type, the way the document is numbered and its number, which stay as they were posted (QT-63 b).
 * `attachments` is the whole list: a file left out is detached, with the same reason (chốt 6a A6).
 */
export type TAmendedJournalEntry = Omit<
  IJournalEntryInput,
  'documentTypeId' | 'documentNumberSource' | 'documentNumber' | 'expectedDocumentNumber'
>;

/**
 * The body of `POST /journal-entries/:id/amend` (route 3.2). Lines sent with their `id` are changed
 * in place; a line without one is new; a saved line left out is deleted (D-14).
 *
 * Refused with `JOURNAL_ENTRY_AMEND_BLOCKED` (`details`: the blockers of 3.1),
 * `JOURNAL_ENTRY_POST_BLOCKED` (`details`: what keeps the amended entry from the books, as when
 * posting), `JOURNAL_ENTRY_NO_CHANGE` (UC 4.5, 3b), `LEDGER_BUSY`.
 */
export interface IAmendJournalEntryInput {
  version: number;
  /** Required, at most `JOURNAL_AMEND_REASON_MAX_LENGTH`. */
  reason: string;
  entry: TAmendedJournalEntry;
}

/** The answer of route 3.2 (chốt 6a A7). */
export interface IAmendedJournalEntry {
  /** As its page reads it: `needsMisaReexport` says the toast of UC 4.5, 6a. */
  entry: IJournalEntryDetail;
  /** The line of "Lịch sử sửa" the amendment made. */
  revisionNo: number;
  /** Such as `CASH_FLOW_SPLIT_RESET` (M-10). */
  notices: IJournalNotice[];
}

/**
 * The body of `POST /journal-entries/:id/cancel` (route 3.3, QT-28): only a posted entry. It
 * answers with the entry, now `CANCELLED`, as its page reads it.
 */
export interface ICancelJournalEntryInput {
  version: number;
  /** Required, at most `JOURNAL_CANCEL_REASON_MAX_LENGTH`. */
  reason: string;
}

/**
 * The body of `POST /journal-entries/:id/reversal` (route 3.4, chốt 6a A8), with an
 * `Idempotency-Key` header: pressed twice, it makes one reversal.
 *
 * The reversal is made, posted, and its original marked as reversed in one go (QT-21, v0.4.0): a
 * refusal leaves nothing behind, no draft and no number taken. A field left empty, or a basis too
 * long, is refused as `FIELDS_REJECTED`, with `fieldErrors` naming it. A posting date outside
 * `reversalPostingDateRange` is refused as `JOURNAL_ENTRY_INVALID`, at the `field` `postingDate`; a
 * document number the rules refuse as `JOURNAL_ENTRY_POST_BLOCKED`, at `documentNumber`. The
 * original that cannot be reversed: `JOURNAL_ENTRY_AMEND_BLOCKED`. A company without its chief
 * accountant: `CHIEF_ACCOUNTANT_MISSING`.
 */
export interface IReverseJournalEntryInput {
  /** Of the original. */
  version: number;
  postingDate: string;
  /** "Căn cứ quy định" (QT-21 a), at most `JOURNAL_REVERSAL_BASIS_MAX_LENGTH`. */
  reversalBasis: string;
  /**
   * The files of the basis, kept beforehand by the upload route (1.9). At least one (QT-21 j, chốt
   * 6a D10): they are attached with the purpose `REVERSAL_BASIS`.
   */
  basisFileIds: string[];
  /**
   * Only when no numbering rule of the document type of the original is in force on the posting
   * date (M-19): `number` of route 1.6 is then `null`, and the user types it.
   */
  documentNumber?: string;
}

/** The answer of route 3.4. */
export interface IReversedJournalEntry {
  /** The reversal, posted: its `entryNumber` is the one of the toast "Đã đảo bút toán … bằng …". */
  entry: IJournalEntry;
  /** Always posted. Only for a page opened before v0.4.0, as `reversalDescription` above. */
  postResult?: IJournalPostResult;
}

/** A line of "Lịch sử sửa" (route 3.5, QT-29): one amendment or the cancellation. */
export interface IJournalRevision {
  /** 1, 2, 3… within the entry. */
  revisionNo: number;
  kind: EJournalRevisionKind;
  actor: IUserRef;
  at: string;
  reason: string;
}

/**
 * The entry as it stood before or after one revision: what the card "Thông tin chung" and the table
 * of lines show. References carry the code and the name they had then.
 */
export type TJournalRevisionSnapshot = Pick<
  IJournalEntry,
  | 'postingDate'
  | 'documentDate'
  | 'documentType'
  | 'documentNumber'
  | 'description'
  | 'currencyCode'
  | 'exchangeRate'
  | 'template'
  | 'totalAmount'
  | 'lines'
  | 'attachments'
  | 'cashFlowLines'
>;

/** `GET /journal-entries/:id/revisions/:revisionNo` (route 3.6): "Xem bản chụp". */
export interface IJournalRevisionDetail extends IJournalRevision {
  before: TJournalRevisionSnapshot;
  /** `null` for a cancellation: the entry left the books as it was. */
  after: TJournalRevisionSnapshot | null;
}

/**
 * The body of `POST /journal-entries/:id/attachments` (route 3.7, chốt 6a A13): one or more files,
 * kept beforehand by the upload route (1.9).
 */
export interface IAttachJournalFilesInput {
  /** Of the entry. */
  version: number;
  /**
   * Required on a posted entry (QT-11 f): `ATTACHMENT_REASON_REQUIRED` otherwise. A draft takes
   * `null`. At most `JOURNAL_ATTACHMENT_REASON_MAX_LENGTH`.
   */
  reason: string | null;
  files: IJournalAttachmentInput[];
}

/** The body of `POST /journal-entries/:id/attachments/:attachmentId/remove` (route 3.8). */
export interface IDetachJournalFileInput {
  /** Of the entry. */
  version: number;
  /** As for attaching. A posted entry keeps the file, marked as detached, by whom and why. */
  reason: string | null;
}

/**
 * What routes 3.7 and 3.8 answer: the files of the entry after the change, and what moved with
 * them. A posted entry of a locked period refuses both with `ATTACHMENT_PERIOD_LOCKED`.
 */
export interface IJournalEntryAttachments {
  /** Of the entry, for the next write. */
  version: number;
  attachments: IJournalAttachment[];
  /** Empty: "Thiếu tệp" goes. */
  missingAttachmentReasons: EMissingAttachmentReason[];
}

/**
 * The body of `PATCH /journal-entries/:id/attachments/:attachmentId` (route 3.10). It answers with
 * the file. A field left out stays as it is; `null` empties it.
 */
export interface IUpdateJournalAttachmentInput {
  /** Of the file (`IJournalAttachment.version`), not of the entry. Another: `JOURNAL_ENTRY_STALE`. */
  version: number;
  fileCategory?: string | null;
  /** At most `JOURNAL_ATTACHMENT_NOTE_MAX_LENGTH`. */
  note?: string | null;
}
