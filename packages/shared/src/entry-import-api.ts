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
import type { EEntrySide } from './journal-entry';
import type { ICodedRef } from './partner';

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
  /** 2e: for all the rows of an old account that ask for one. */
  misaAccounts: { misaAccountCode: string; accountId: string }[];
  /** 2g: for all the rows with that Finny account in the file. */
  accounts: { accountCode: string; accountId: string }[];
  /** For one side of one row, over the two above. The only choice after 2h and an empty cell. */
  rows: IEntryImportRowChoice[];
  /** 2k, "Gộp vào bút toán Nháp đó". `rowNo`: the first row of what would be an entry of its own. */
  merges: { rowNo: number; journalEntryId: string }[];
}

/** The most any list of the choices holds: the two sides of every row of a file. */
export const ENTRY_IMPORT_ROW_CHOICES_MAX = 20_000;
/** A row choice is some 80 characters of JSON. */
export const ENTRY_IMPORT_MAX_BODY_BYTES = 2 * 1024 * 1024;

/** One side of a row that waits for its account. */
export interface IEntryImportAskRow {
  rowNo: number;
  side: EEntrySide;
  documentNumber: string | null;
  amount: number;
  /** The account it goes to with the choices made: `null` until one is. */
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
  /** 2h and an empty old account are asked row by row, so of one row: two sides of it for 2h. */
  rows: IEntryImportAskRow[];
  /** Whether its documents go in as things are. */
  isAnswered: boolean;
}

/** Why a draft of 2k does not take the rows. */
export const EEntryImportMergeRefusal = {
  /** An entry has one currency. */
  OtherCurrency: 'OTHER_CURRENCY',
  /** More than `JOURNAL_LINES_MAX` lines together. */
  TooManyLines: 'TOO_MANY_LINES',
  /** Its period is locked. */
  PeriodLocked: 'PERIOD_LOCKED',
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
  /** The table has an account in use for it, which one file does not change. */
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
  duplicates: IEntryImportDuplicate[];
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
