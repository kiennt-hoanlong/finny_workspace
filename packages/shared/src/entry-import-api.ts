/**
 * FIN-13 UC 4.17: what the routes of the catch-up entry imports ("Bút toán nhập bù") take and answer.
 * Amounts in dong are whole numbers, a date is `YYYY-MM-DD`, a month `YYYY-MM`.
 *
 * "Nhập" keeps the file and answers the id of its check; nothing is made of it until "Lập bút toán
 * Nháp". Until then `review` checks the file again with the choices made so far, each time against
 * the catalogues and the books as they are.
 */
import type {
  EEntryImportAskCode,
  EEntryImportColumn,
  TEntryImportFault,
  TEntryImportMark,
  TEntryImportReminder,
} from './entry-import';
import type { EEntrySide, EJournalEntryStatus, IJournalIssue } from './journal-entry';
import type { ICodedRef } from './partner';
import type { IUserRef } from './user';

/** The part of the multipart body of `POST /entry-imports/checks` that holds the file. */
export const ENTRY_IMPORT_FILE_FIELD = 'file';

/** The answer of `POST /entry-imports/checks`: a file that can be read, kept to be checked. */
export interface IEntryImportCheckRef {
  /** The id of the check, for the page to open. */
  id: string;
  fileName: string;
}

/** A Finny account chosen on "màn hình kiểm". */
export interface IEntryImportRowChoice {
  rowNo: number;
  side: EEntrySide;
  accountId: string;
}

/** What was chosen on "màn hình kiểm". The page keeps it; every route is sent all of it. */
export interface IEntryImportChoices {
  /**
   * For all the rows of an old account: one the lookup table has no usable account for (2e), or one
   * whose account is another in this import alone (1426-q1).
   */
  misaAccounts: { misaAccountCode: string; accountId: string }[];
  /** 2g: for all the rows with that Finny account in the file. */
  accounts: { accountCode: string; accountId: string }[];
  /**
   * For one side of one row, over the two above (1426-q2). The only choice after 2h and an empty cell.
   * An account the file gives itself, and that can be used, is changed by none but that of 2h.
   */
  rows: IEntryImportRowChoice[];
  /** 2k, "Gộp vào bút toán Nháp đó". `rowNo`: the first row of what would be an entry of its own. */
  merges: { rowNo: number; journalEntryId: string }[];
  /** "Lưu vào bảng tra": whether what was chosen for an old account is kept for the next file. */
  isLookupSaved: boolean;
}

/** The most any list of the choices holds: the two sides of every row of a file. */
export const ENTRY_IMPORT_ROW_CHOICES_MAX = 20_000;
/** A row choice is some 80 characters of JSON. */
export const ENTRY_IMPORT_MAX_BODY_BYTES = 2 * 1024 * 1024;

/** One side of a row in a line of "Tài khoản trong tệp". */
export interface IEntryImportAskRow {
  rowNo: number;
  side: EEntrySide;
  documentNumber: string | null;
  amount: number;
  /** The account of this row alone; `null` when it goes to that of the line, if it has one. */
  account: ICodedRef | null;
}

/** A line of "Tài khoản trong tệp": what one choice answers. */
export interface IEntryImportAccountAsk {
  code: EEntryImportAskCode;
  /**
   * What its rows have in common: the old account (2e), the Finny account of the file (2g), the
   * account on both sides (2h); `null` for an empty old account.
   */
  accountCode: string | null;
  /** The name of the old account in the lookup table; `null` for the others. */
  accountName: string | null;
  /** 2g, "như 1121": `null` when no account under it takes a line. */
  suggestedCode: string | null;
  /** The one chosen for all its rows; `null` until one is, and for what is asked row by row. */
  account: ICodedRef | null;
  /** 2h and an empty old account are asked row by row, so of one row: two sides of it for 2h. */
  rows: IEntryImportAskRow[];
  /** Whether its documents go in as things are. */
  isAnswered: boolean;
}

/**
 * A line of "Tài khoản trong tệp" that asks nothing: the lookup table has a Finny account for the old
 * one, which may be another in this import alone (1426-q1).
 */
export interface IEntryImportMatchedAccount {
  misaAccountCode: string;
  /** Its name in the lookup table. */
  accountName: string | null;
  /** Of the table, or chosen in its place for all its rows. */
  account: ICodedRef;
  /** Those whose Finny account the file does not give itself. */
  rows: IEntryImportAskRow[];
}

/** Why a draft of 2k does not take the rows. */
export const EEntryImportMergeRefusal = {
  /** An entry has one currency. */
  OtherCurrency: 'OTHER_CURRENCY',
  /** More than `JOURNAL_LINES_MAX` lines together. */
  TooManyLines: 'TOO_MANY_LINES',
  /** Its period is locked. */
  PeriodLocked: 'PERIOD_LOCKED',
  /** The caller may make entries, but not edit one that is there ("Sửa"). */
  EditNotAllowed: 'EDIT_NOT_ALLOWED',
} as const;

export type EEntryImportMergeRefusal =
  (typeof EEntryImportMergeRefusal)[keyof typeof EEntryImportMergeRefusal];

export interface IEntryImportDuplicateDraft {
  id: string;
  /** The file of the import that made it; `null` for a draft typed by hand. */
  importFileName: string | null;
  documentDate: string;
  postingDate: string;
  /** `null` when it has pay and the caller may not see any (QT-59 d). */
  totalAmount: number | null;
  refusal: EEntryImportMergeRefusal | null;
}

/** 2k: a number the company has already, of the same type and in the same year. */
export interface IEntryImportDuplicate {
  /** The first row of the entry the file would make. */
  rowNo: number;
  documentNumber: string;
  voucherTypeName: string;
  /** Of the document date. */
  year: number;
  /** Of the entry the file would make: merged rows take the days of the draft instead. */
  documentDate: string;
  postingDate: string;
  /** The entries posted with it. */
  postedEntryNumbers: string[];
  drafts: IEntryImportDuplicateDraft[];
  /** The draft chosen to take the rows; `null`: "Tạo bút toán riêng". */
  mergedInto: string | null;
}

/** Why a choice is not kept in the lookup table, though the import takes it. */
export const EEntryImportUnkeptReason = {
  /** 2s: the account is of one company only. */
  OwnAccount: 'OWN_ACCOUNT',
  /** 2e: the old account is not one of the table. */
  CodeUnknown: 'CODE_UNKNOWN',
  /** The rows of the old account were given different accounts. */
  ChoicesDiffer: 'CHOICES_DIFFER',
  /** The table has an account in use for it, which one file does not change (1426-q1). */
  LookupKept: 'LOOKUP_KEPT',
} as const;

export type EEntryImportUnkeptReason =
  (typeof EEntryImportUnkeptReason)[keyof typeof EEntryImportUnkeptReason];

export interface IEntryImportUnkeptChoice {
  reason: EEntryImportUnkeptReason;
  misaAccountCode: string;
  /** The account chosen; `null` when several were. */
  accountCode: string | null;
  /** 2s, "của Hoàn Long"; `null` for the others. */
  companyName: string | null;
}

/** What rows say in a box their entry has no use for, and which is left out. */
export interface IEntryImportUnusedValue {
  column: EEntryImportColumn;
  /** The accounts that do not use it; none when it is the currency that does not. */
  accountCodes: string[];
  rows: { rowNo: number; value: string }[];
}

/** "Chứng từ bị bỏ qua": all the rows of a number, or one row without any. */
export interface IEntryImportSkippedDocument {
  /** `null` when the cell is empty, or longer than a number may be. */
  documentNumber: string | null;
  rowNos: number[];
  faults: TEntryImportFault[];
  /** Of its rows; `null` when one of them has no amount to add, or the reader may not see pay. */
  totalAmount: number | null;
}

/** "Màn hình kiểm": the file against the catalogues and the books, with the choices made. */
export interface IEntryImportReview {
  id: string;
  fileName: string;
  /** The first and the last month of its posting dates; `null` when none is to be caught up on. */
  fromMonth: string | null;
  toMonth: string | null;
  rowCount: number;
  documentCount: number;
  /** The drafts "Lập bút toán Nháp" makes as things are, those that take merged rows left out. */
  entryCount: number;
  asks: IEntryImportAccountAsk[];
  matches: IEntryImportMatchedAccount[];
  duplicates: IEntryImportDuplicate[];
  /** Which entries the numbers of the file are of, for `ICreateEntryImportInput`. */
  duplicatesKey: string;
  reminders: TEntryImportReminder[];
  unkeptChoices: IEntryImportUnkeptChoice[];
  unusedValues: IEntryImportUnusedValue[];
  marks: TEntryImportMark[];
  skipped: IEntryImportSkippedDocument[];
}

/**
 * The answer of `POST /entry-imports/checks/:id/review`: what the file makes, or the import that was
 * already made of it, by this user or by another (3b, 3c).
 */
export type TEntryImportCheckAnswer =
  { entryImportId: null; review: IEntryImportReview } | { entryImportId: string; review: null };

/** `POST /entry-imports`, "Lập bút toán Nháp": of a check, with everything chosen on it. */
export interface ICreateEntryImportInput {
  checkId: string;
  choices: IEntryImportChoices;
  /**
   * Of the review on screen. With other entries of those numbers in the books since, nothing is made
   * (`ENTRY_IMPORT_STALE`): nobody was told of them. Left out, none is looked for.
   */
  duplicatesKey?: string;
}

/** What "Lập bút toán Nháp" made; asked for again, the same answer. */
export interface IMadeEntryImport {
  id: string;
  fileName: string;
  /** The drafts it made. */
  entryCount: number;
  /** The documents whose rows went into a draft that was there. */
  mergedCount: number;
  skippedCount: number;
}

/** Worked out from the entries of an import each time it is read. */
export const EEntryImportStatus = {
  /** No entry of it has a number: it may have no entry at all. */
  Draft: 'DRAFT',
  /** "Đã ghi sổ một phần". */
  PartlyPosted: 'PARTLY_POSTED',
  Posted: 'POSTED',
  /** "Hủy lần nhập". */
  Cancelled: 'CANCELLED',
} as const;

export type EEntryImportStatus = (typeof EEntryImportStatus)[keyof typeof EEntryImportStatus];

/** A row of `GET /entry-imports`, newest first. */
export interface IEntryImport {
  id: string;
  fileName: string;
  /** "Kỳ trong tệp", by the posting dates the file had; `null` when none is to be caught up on. */
  fromMonth: string | null;
  toMonth: string | null;
  /** "Người nhập", "Thời điểm nhập": of "Lập bút toán Nháp". */
  createdBy: IUserRef;
  createdAt: string;
  status: EEntryImportStatus;
  /** "Số bút toán": those it has now, cancelled and reversed ones too. */
  entryCount: number;
  /** Those still to be posted. */
  draftCount: number;
  /** Those in the books, which cancelling the import cancels. */
  postedCount: number;
  version: number;
}

/** Where the rows of a document merged into a draft are now, and what becomes of them. */
export const EMergedRowsState = {
  /** In the draft: they go out of it when the import is deleted or cancelled. */
  Removable: 'REMOVABLE',
  /**
   * In the entry, where they stay whatever becomes of the import: it is no draft any more, or would
   * not balance, or would have fewer than two lines, without them.
   */
  Kept: 'KEPT',
  /** Nowhere: the import was cancelled, or somebody took the lines out of the draft. */
  TakenOut: 'TAKEN_OUT',
} as const;

export type EMergedRowsState = (typeof EMergedRowsState)[keyof typeof EMergedRowsState];

/** A document whose rows were added to a draft that was there. */
export interface IEntryImportMergedDocument {
  documentNumber: string;
  rowNos: number[];
  /** `null` when the reader may not see pay. */
  totalAmount: number | null;
  /** The entry that took them, as it is now; `null` when it was deleted since. */
  entry: IEntryImportMergeTarget | null;
  rowsState: EMergedRowsState;
}

/**
 * Rows of another file that an entry of the import took: they go with the entry when the import is
 * deleted or cancelled.
 */
export interface IEntryImportTakenInDocument {
  /** The one its entry has now; `null` when it lacks it. */
  documentNumber: string | null;
  /** The file the rows came from. */
  fileName: string;
}

export interface IEntryImportMergeTarget {
  id: string;
  entryNumber: string | null;
  documentNumber: string | null;
  status: EJournalEntryStatus;
}

/** `GET /entry-imports/:id`. Its entries are a list of their own, by page. */
export interface IEntryImportDetail extends IEntryImport {
  rowCount: number;
  /** Those of the file, the ones left out and the ones merged included. */
  documentCount: number;
  /** "Tổng Nợ", which "Tổng Có" equals, of all its entries; `null` when `payrollMasked`. */
  totalAmount: number | null;
  /** It says what people are paid, which the reader may not see: no total is told. */
  payrollMasked: boolean;
  skipped: IEntryImportSkippedDocument[];
  merged: IEntryImportMergedDocument[];
  /** Of its drafts and of its entries in the books. */
  takenIn: IEntryImportTakenInDocument[];
  /** "Tháng này đã có lương nhập bù, kiểm để tránh ghi hai lần". */
  hasPayrollImport: boolean;
  /** The last "Ghi sổ lần nhập" that posted anything: who, when, and what. */
  lastPostedBy: IUserRef | null;
  lastPostedAt: string | null;
  lastPosting: IEntryImportPosting | null;
  cancelledBy: IUserRef | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

/** Entry numbers that follow each other; the same one twice for a single entry. */
export interface IEntryImportNumberRange {
  first: string;
  last: string;
}

/** What "Ghi sổ lần nhập" posted. */
export interface IEntryImportPosting {
  postedCount: number;
  /** "Từ BT-2025-00001 đến BT-2025-00002": one a fiscal year, oldest first. */
  entryNumbers: IEntryImportNumberRange[];
}

/**
 * `POST /entry-imports/:id/post`: the import as the dialog showed it. Another version, or another
 * number of drafts or of documents, means that somebody acted on it since (5c).
 */
export interface IPostEntryImportInput {
  version: number;
  draftCount: number;
  /** How many documents of other files its entries had taken (`takenIn`): they are posted too. */
  takenInCount: number;
}

/**
 * Every draft that can be is posted, the others stay and `GET /entry-imports/:id/issues` says what
 * keeps them (5a). Asked for again by whoever posted them, the same answer.
 */
export interface IPostedEntryImport {
  /** As it is now: `draftCount` are those that stayed. */
  entryImport: IEntryImport;
  /** `null`: none of them could be posted. */
  posting: IEntryImportPosting | null;
}

/**
 * `DELETE /entry-imports/:id`, of an import none of whose entries was ever posted: the import as the
 * dialog showed it. Any other means that somebody acted on it since (5c).
 */
export interface IDeleteEntryImportInput {
  version: number;
  draftCount: number;
  /** How many documents of other files the dialog said would go with it (`takenIn`). */
  takenInCount: number;
  /** How many entries keep the rows of its file (`KEPT` in `merged`): the dialog names them. */
  keptInCount: number;
}

/** The reason of "Hủy lần nhập", kept with every entry cancelled. */
export const ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH = 1000;

/** `POST /entry-imports/:id/cancel`, of an import with an entry that was posted. */
export interface ICancelEntryImportInput extends IDeleteEntryImportInput {
  /** The entries in the books, which are to be cancelled. */
  postedCount: number;
  /** Required, at most `ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH`. */
  reason: string;
}

/** Its entries in the books are cancelled and its drafts deleted, or nothing is (7a, 7c). */
export interface ICancelledEntryImport {
  entryImport: IEntryImport;
  /** Those cancelled now: the ones cancelled or reversed before are left as they were. */
  cancelledCount: number;
}

/**
 * A row of `GET /entry-imports/:id/issues`, "Dòng cần bổ sung trước khi ghi sổ" and "Lỗi khi ghi
 * sổ": something that keeps a draft from being posted as it is now, in the order of the file.
 */
export interface IEntryImportIssue {
  /** The draft to complete. */
  entryId: string;
  /** The one the draft has now, whatever its file said; `null` when it lacks it. */
  documentNumber: string | null;
  /** The row at fault; for the whole draft, or a line typed since, the first row of its document. */
  rowNo: number;
  /** The file of `rowNo` when it is of another import, whose rows were added to the draft. */
  fileName: string | null;
  issue: IJournalIssue;
}

/** Query of the lists of `/entry-imports`: 50 a page. */
export interface IEntryImportPageQuery {
  page?: number;
}

/** A row of `GET /entry-imports/:id/entries`, in the order of the file. */
export interface IEntryImportListEntry {
  id: string;
  /** The first row of its document in the file. */
  rowNo: number;
  entryNumber: string | null;
  documentNumber: string | null;
  postingDate: string;
  description: string;
  /** `null` when the entry is about pay and the reader may not see any. */
  totalAmount: number | null;
  status: EJournalEntryStatus;
}

/** A row of a document left out, as the file has it. */
export interface IEntryImportErrorRow {
  rowNo: number;
  /**
   * Of the columns of the template, in its order, days as dd/mm/yyyy. `null` for an empty cell, and
   * for one that shows an error: left as "#N/A", it would be read as a text the next time.
   */
  cells: (string | number | null)[];
}

/**
 * "Tải tệp lỗi": every row of the documents left out. The page makes the workbook of it, with the
 * "Lỗi" column: it words the faults.
 */
export interface IEntryImportErrorFile {
  fileName: string;
  skipped: IEntryImportSkippedDocument[];
  rows: IEntryImportErrorRow[];
}
