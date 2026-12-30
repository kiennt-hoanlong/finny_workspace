/**
 * FIN-03 UC 4.6: importing partners from an Excel file. Each upload is an import ("lượt nhập")
 * that is kept. The browser reads the file and sends its rows as text; the server checks each row
 * on its own and gives it exactly one result (QT-15, QT-16). A row that looks like a partner the
 * directory holds waits for a choice on the "Dòng chờ chọn" tab (QT-21, QT-22).
 */
import { EPartnerKind } from './partner';
import { foldSearchText } from './text';

import type { ICodedRef, IPartnerSaveMergeSuggestion } from './partner';
import type { IPartnerDuplicateSuggestion } from './partner-duplicate';
import type { IUserRef } from './user';

/** UC 4.6 2b: at most this many rows in a file. */
export const PARTNER_IMPORT_MAX_ROWS = 5000;
/** UC 4.6 2b: at most 5 MB a file. Only the browser sees the file, so only the browser checks it. */
export const PARTNER_IMPORT_MAX_FILE_BYTES = 5 * 1024 * 1024;
/**
 * The largest body `POST /partner-imports` takes. The rows of a 5 MB file come out larger as JSON,
 * past 10 MB for 5000 full rows. The backend takes this much on that route and the frontend server
 * on any route; a larger body is answered 413 `PARTNER_IMPORT_TOO_LARGE`. nginx takes 1 MB more, so
 * that answer, not its own page, reaches the browser.
 */
export const PARTNER_IMPORT_MAX_BODY_BYTES = 32 * 1024 * 1024;
export const PARTNER_IMPORT_FILE_NAME_MAX_LENGTH = 255;
/** Excel's own limit for a cell, so a file Excel wrote never goes over it. */
export const PARTNER_IMPORT_CELL_MAX_LENGTH = 32_767;
/** QT-38. */
export const PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH = 1000;

/** Where the rows of an import come from: a file, or a sync run of FIN-04. */
export const EPartnerImportSource = {
  Excel: 'EXCEL',
  /** Made by FIN-04 for a sync run: no file, no uploader. */
  Sync: 'SYNC',
} as const;

export type EPartnerImportSource = (typeof EPartnerImportSource)[keyof typeof EPartnerImportSource];

export const EPartnerImportStatus = {
  /** Đang chờ: the rows are saved and wait for their turn. */
  Pending: 'PENDING',
  /** Đang xử lý */
  Processing: 'PROCESSING',
  /** Hoàn tất: every row has its result. */
  Completed: 'COMPLETED',
  /** Thất bại: the run stopped at `failedAtRowNumber` (UC 4.6 3a); the rows before it keep theirs. */
  Failed: 'FAILED',
} as const;

export type EPartnerImportStatus = (typeof EPartnerImportStatus)[keyof typeof EPartnerImportStatus];

/** The one result of a row (UC 4.6 step 4). */
export const EPartnerImportRowResult = {
  /** Đã nhập: the row created a partner, or was linked to one by a sync. */
  Imported: 'IMPORTED',
  /** Lỗi */
  Error: 'ERROR',
  /** Bỏ qua */
  Skipped: 'SKIPPED',
  /** Chờ chọn: the row looks like partners of the directory and waits for someone to choose. */
  Pending: 'PENDING',
} as const;

export type EPartnerImportRowResult =
  (typeof EPartnerImportRowResult)[keyof typeof EPartnerImportRowResult];

/**
 * The columns of the template (UC 4.6 step 1), in their order: table 4.2 without fields 9, 10
 * and 17, then the four bank account columns of QT-28 c. They are the keys of a row's `cells`.
 */
export const EPartnerImportColumn = {
  /** Left empty, the partner is given a code (QT-02). */
  Code: 'code',
  Name: 'name',
  ShortName: 'shortName',
  /** A word of `PARTNER_IMPORT_KIND_WORDS`. */
  Kind: 'kind',
  /** Yes/no columns take a word of `PARTNER_IMPORT_FLAG_WORDS`. */
  IsForeign: 'isForeign',
  TaxCode: 'taxCode',
  IsCustomer: 'isCustomer',
  IsSupplier: 'isSupplier',
  Address: 'address',
  Email: 'email',
  Phone: 'phone',
  ContactName: 'contactName',
  ReceivableCreditDays: 'receivableCreditDays',
  PayableCreditDays: 'payableCreditDays',
  /** Số giấy tờ: individuals only. */
  IdentityNo: 'identityNo',
  /**
   * Group codes, separated by commas (QT-35 d). Each code is trimmed and counted once, empty
   * pieces are left out, and a code is matched whatever its case.
   */
  GroupCodes: 'groupCodes',
  Note: 'note',
  /** The short name of a bank of the catalogue, "Vietcombank" (QT-28 c). */
  BankShortName: 'bankShortName',
  BankAccountNo: 'bankAccountNo',
  BankAccountHolder: 'bankAccountHolder',
  BankBranch: 'bankBranch',
} as const;

export type EPartnerImportColumn = (typeof EPartnerImportColumn)[keyof typeof EPartnerImportColumn];

/** A row as typed in the file: trimmed text, an empty cell left out. The server reads the types. */
export type TPartnerImportCells = Partial<Record<EPartnerImportColumn, string>>;

export interface IPartnerImportRowInput {
  /** The row's number: 1 is the first row under the header row. An empty row keeps its number. */
  rowNumber: number;
  cells: TPartnerImportCells;
}

/** The body of `POST /partner-imports`. */
export interface ICreatePartnerImportInput {
  fileName: string;
  /** 1 to `PARTNER_IMPORT_MAX_ROWS` rows, empty rows left out, each number once. */
  rows: IPartnerImportRowInput[];
}

/** Query of `GET /partner-imports`: newest first. */
export interface IPartnerImportListQuery {
  page?: number;
  limit?: number;
  source?: EPartnerImportSource;
  /** `true`: only the imports with rows waiting for a choice, the filter of "Dòng chờ chọn". */
  hasPending?: boolean;
}

/** One import ("lượt nhập"). */
export interface IPartnerImport {
  id: string;
  source: EPartnerImportSource;
  /** `null` for a sync run. */
  fileName: string | null;
  /** The outside system of a sync run, "Lark"; `null` for a file. */
  externalSystem: string | null;
  createdAt: string;
  /** "Người tải". `null` when the system started it: a scheduled sync ("Hệ thống"). */
  createdBy: IUserRef | null;
  status: EPartnerImportStatus;
  /** The rows sent: empty rows are left out. */
  totalRows: number;
  /**
   * The number of the last row sent. Rows keep their number in the file, so this can be more
   * than `totalRows`; "Dừng ở dòng 37 của 120" counts to it.
   */
  lastRowNumber: number;
  /** "Thành công": rows Imported. The counts move as rows are processed and decided. */
  importedCount: number;
  errorCount: number;
  skippedCount: number;
  pendingCount: number;
  /** A failed import: the number of the row it stopped at, out of `lastRowNumber`. */
  failedAtRowNumber: number | null;
  /** The file as uploaded can be downloaded again ("Tải tệp gốc"). Not kept yet: always false. */
  hasSourceFile: boolean;
}

/** Why a row got its result. The page words it from the locale files; there is no message. */
export const EPartnerImportRowReason = {
  /** Lỗi: `column` is empty but required. */
  Required: 'REQUIRED',
  /** Lỗi: neither customer nor supplier. */
  RoleRequired: 'ROLE_REQUIRED',
  /** Lỗi: the code is longer than the code may be. */
  CodeTooLong: 'CODE_TOO_LONG',
  /** Lỗi: the tax code is not in a form of QT-04. */
  InvalidTaxCode: 'INVALID_TAX_CODE',
  /**
   * Lỗi: no bank of the catalogue has that short name. Only in imports made while a wrong account
   * still kept its partner out; since then see `EPartnerImportAccountFault`.
   */
  BankNotFound: 'BANK_NOT_FOUND',
  /** Lỗi: the account number is not 6 to 20 digits. In older imports only, as `BankNotFound`. */
  InvalidBankAccountNo: 'INVALID_BANK_ACCOUNT_NO',
  /** Lỗi: `value` is a group code the catalogue does not have (QT-35 e). */
  GroupNotFound: 'GROUP_NOT_FOUND',
  /** Lỗi: `value` is the code of an inactive group, which keeps its partners but takes no new one. */
  GroupInactive: 'GROUP_INACTIVE',
  /** Lỗi: the row names more than `PARTNER_GROUPS_MAX` groups. */
  TooManyGroups: 'TOO_MANY_GROUPS',
  /** Lỗi: `column` is longer than the field may be. */
  TooLong: 'TOO_LONG',
  /** Lỗi: `column` holds text the field cannot take, such as a word that is not yes or no. */
  InvalidValue: 'INVALID_VALUE',
  /** Bỏ qua: a partner has, or had, that code (QT-16 b). */
  CodeExists: 'CODE_EXISTS',
  /** Bỏ qua: a row of an earlier import with the same name, tax code or ID number still waits. */
  PendingInEarlierImport: 'PENDING_IN_EARLIER_IMPORT',
  /** Bỏ qua: someone chose "Dùng đối tác này"; `value` is the code of the partner used. */
  UsedExisting: 'USED_EXISTING',
  /** Bỏ qua: someone chose "Bỏ qua dòng này"; `value` is the reason they gave. */
  SkippedByUser: 'SKIPPED_BY_USER',
  /** Chờ chọn: see `suggestions`. */
  DuplicateSuggested: 'DUPLICATE_SUGGESTED',
} as const;

export type EPartnerImportRowReason =
  (typeof EPartnerImportRowReason)[keyof typeof EPartnerImportRowReason];

export interface IPartnerImportRowReasonDetail {
  code: EPartnerImportRowReason;
  /** The column at fault: `REQUIRED`, `TOO_LONG`, `INVALID_VALUE`. */
  column: EPartnerImportColumn | null;
  /**
   * `GROUP_NOT_FOUND`, `GROUP_INACTIVE`: the group code; `USED_EXISTING`: a partner code;
   * `SKIPPED_BY_USER`: the reason.
   */
  value: string | null;
}

/**
 * What is wrong with the bank account of a row (QT-28 d): the partner is added without it, and the
 * row is Imported all the same. The page words it from the locale files.
 */
export const EPartnerImportAccountFault = {
  /** No bank of the catalogue has that short name. */
  BankNotFound: 'BANK_NOT_FOUND',
  /** The account number has not the form of `PARTNER_BANK_ACCOUNT_NO_PATTERN`. */
  InvalidAccountNo: 'INVALID_ACCOUNT_NO',
  /** `column` is empty. */
  Missing: 'MISSING',
  /** `column` is longer than the field may be. */
  TooLong: 'TOO_LONG',
} as const;

export type EPartnerImportAccountFault =
  (typeof EPartnerImportAccountFault)[keyof typeof EPartnerImportAccountFault];

export interface IPartnerImportAccountNote {
  fault: EPartnerImportAccountFault;
  /** The column at fault, one of the four of the bank account. */
  column: EPartnerImportColumn;
}

export interface IPartnerImportRow {
  id: string;
  importId: string;
  rowNumber: number;
  /** `null`: a failed import stopped before the row. */
  result: EPartnerImportRowResult | null;
  /** `null` for a row Imported, and a row not reached. */
  reason: IPartnerImportRowReasonDetail | null;
  /**
   * As sent, to who uploaded the file, and in the error file to who may edit partners too. Anyone
   * else, and everyone on the "Dòng chờ chọn" tab, reads a person's numbers masked (QT-34 a): the ID
   * number of any row, the tax code and account number of a row that does not say it is an
   * organization, and those of an organization that a person of the directory has too.
   */
  cells: TPartnerImportCells;
  /** The partner the row created, or the one chosen for it. */
  partner: ICodedRef | null;
  /** The row had no code and the partner was given one: "Dòng được tự cấp mã". */
  isCodeAssigned: boolean;
  /**
   * The row created its partner without the bank account it gives: "Dòng chưa thêm được tài khoản
   * ngân hàng". `null` when the account was added, for a row without one, and for one not imported.
   */
  accountNote: IPartnerImportAccountNote | null;
  /** A row waiting for a choice: what it may duplicate, as found when it was checked. */
  suggestions: IPartnerDuplicateSuggestion[];
}

/** The results the result of an import lists: design 4.6 does not list the rows Imported. */
export const PARTNER_IMPORT_REVIEW_RESULTS = [
  EPartnerImportRowResult.Error,
  EPartnerImportRowResult.Skipped,
  EPartnerImportRowResult.Pending,
] as const;

export type TPartnerImportReviewResult = (typeof PARTNER_IMPORT_REVIEW_RESULTS)[number];

/** Query of `GET /partner-imports/:id/rows`: by row number. */
export interface IPartnerImportRowQuery {
  page?: number;
  limit?: number;
  /** Left out: the three of `PARTNER_IMPORT_REVIEW_RESULTS`. */
  result?: TPartnerImportReviewResult;
}

/** Query of `GET /partner-imports/:id/assigned-codes`: the rows given a code, by row number. */
export interface IPartnerImportAssignedCodeQuery {
  page?: number;
  limit?: number;
}

/**
 * Query of `GET /partner-imports/:id/account-notes`: the rows imported without their bank account,
 * by row number.
 */
export interface IPartnerImportAccountNoteQuery {
  page?: number;
  limit?: number;
}

/** What a row waiting for a choice shows of its import. */
export type TPartnerImportRef = Pick<
  IPartnerImport,
  'id' | 'source' | 'fileName' | 'externalSystem' | 'createdAt'
>;

/** A row of the "Dòng chờ chọn" tab, which gathers the rows of every import. */
export interface IPartnerImportPendingRow extends IPartnerImportRow {
  import: TPartnerImportRef;
  /**
   * The code the row came with, in its stored form, once it is taken (QT-01): "Không phải, thêm
   * đối tác mới" then adds no partner (UC 4.6 6c). `null` while it is free, and for a row without
   * a code.
   */
  takenCode: string | null;
}

/** Query of `GET /partner-import-rows/pending`: newest import first, then by row number. */
export interface IPartnerImportPendingRowQuery {
  page?: number;
  limit?: number;
  importId?: string;
  source?: EPartnerImportSource;
}

/** The three buttons of a row waiting for a choice (UC 4.6 step 6, QT-22). */
export const EPartnerImportRowAction = {
  /**
   * "Dùng đối tác này": nothing is created; the name in the file becomes an alias, and the code of
   * an Excel row an old code of the partner.
   */
  UseExisting: 'USE_EXISTING',
  /** "Không phải, thêm đối tác mới" */
  CreateNew: 'CREATE_NEW',
  /** "Bỏ qua dòng này" */
  Skip: 'SKIP',
} as const;

export type EPartnerImportRowAction =
  (typeof EPartnerImportRowAction)[keyof typeof EPartnerImportRowAction];

/** The body of `POST /partner-import-rows/:id/resolve`. */
export type TResolvePartnerImportRowInput =
  | {
      action: typeof EPartnerImportRowAction.UseExisting;
      /** One of the row's suggestions. */
      partnerId: string;
      /** The partner is inactive and is used again first (QT-22 g); needs the Delete permission. */
      reactivate?: boolean;
    }
  | { action: typeof EPartnerImportRowAction.CreateNew }
  | {
      action: typeof EPartnerImportRowAction.Skip;
      /** Required, at most `PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH`. */
      reason: string;
    };

/**
 * What `POST /partner-import-rows/:id/resolve` answers: the row decided, and what the choice did
 * beside it, for the message after it.
 */
export interface IResolvedPartnerImportRow extends IPartnerImportRow {
  /**
   * The name of the row, added as an alias. `null` for the other two buttons, and when no name was
   * added: the partner carries it already, or it is only a word such as "Công ty TNHH".
   */
  savedAlias: string | null;
  /**
   * The code of the row, kept as an old code. `null` for the other two buttons, for a row without
   * a code or of a sync, and when a partner has the code already, this one or another (QT-01).
   */
  savedOldCode: string | null;
  /**
   * The merge suggestions "Không phải, thêm đối tác mới" left for an accountant, one for each
   * partner the row suggested (QT-22 f). Empty when an accountant chose, whose pairs are remembered
   * instead (e), when the row ended in error, and for the other two buttons.
   */
  createdMergeSuggestions: IPartnerSaveMergeSuggestion[];
}

/** The form in which a word of a cell is compared: "Tổ  chức" and "to chuc" are the same word. */
export const foldPartnerImportWord = foldSearchText;

type TFlagWords = Record<'yes' | 'no', readonly string[]>;

/** The words a yes/no column takes, folded (UC 4.6 step 1): "Có" or "Không". */
export const PARTNER_IMPORT_FLAG_WORDS = {
  yes: ['co', 'yes'],
  no: ['khong', 'no'],
} as const satisfies TFlagWords;

/** The other words these columns took in earlier releases: a row stored then may still wait. */
const FORMER_FLAG_WORDS = {
  yes: ['x', 'y', '1', 'true'],
  no: ['n', '0', 'false'],
} as const satisfies TFlagWords;

/** The words the kind column takes, folded. */
export const PARTNER_IMPORT_KIND_WORDS = {
  [EPartnerKind.Organization]: ['to chuc', 'organization'],
  [EPartnerKind.Individual]: ['ca nhan', 'individual'],
} as const satisfies Record<EPartnerKind, readonly string[]>;

const isWordOf = (words: readonly string[], value: string): boolean => words.includes(value);

const readFlag = (text: string | undefined, { yes, no }: TFlagWords): boolean | null => {
  const word = foldPartnerImportWord(text ?? '');
  if (word === '' || isWordOf(no, word)) return false;
  return isWordOf(yes, word) ? true : null;
};

/** A yes/no cell of a file: an empty cell is no; `null` is any other text (`INVALID_VALUE`). */
export const parsePartnerImportFlag = (text: string | undefined): boolean | null =>
  readFlag(text, PARTNER_IMPORT_FLAG_WORDS);

/**
 * A yes/no cell of a row that already waits for a choice: it passed the check of its day, so it
 * keeps what it said then, "x" for yes included.
 */
export const parseWaitingPartnerImportFlag = (text: string | undefined): boolean | null =>
  parsePartnerImportFlag(text) ?? readFlag(text, FORMER_FLAG_WORDS);

/** The kind cell: `null` when it is empty or not a kind. */
export const parsePartnerImportKind = (text: string | undefined): EPartnerKind | null => {
  const word = foldPartnerImportWord(text ?? '');
  const kinds = Object.values(EPartnerKind);
  return kinds.find((kind) => isWordOf(PARTNER_IMPORT_KIND_WORDS[kind], word)) ?? null;
};
