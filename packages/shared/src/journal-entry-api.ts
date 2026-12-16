/**
 * FIN-13 UC 4.2 and 4.4: what the routes that draft and post a journal entry take and answer.
 * Amounts in dong are whole numbers; amounts in a foreign currency and rates are decimal strings,
 * since a JSON number cannot hold every one of them. Dates without a time are `YYYY-MM-DD`.
 */
import type { EApiErrorCode } from './api-error';
import type {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
} from './cash-flow';
import type {
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  EMissingAttachmentReason,
  IJournalIssue,
  IJournalNotice,
} from './journal-entry';
import type { ICodedRef } from './partner';
import type { IUserRef } from './user';

/** What one line says besides its account and its amount. The account decides which ones it uses. */
export interface IJournalLineDimensionsInput {
  partnerId: string | null;
  employeeId: string | null;
  departmentId: string | null;
  expenseItemId: string | null;
  projectId: string | null;
  projectItemId: string | null;
  fundSourceId: string | null;
  dueDate: string | null;
}

/** The foreign-currency part of a line. Every field is `null` on a line in dong. */
export interface IJournalLineCurrencyInput {
  foreignAmount: string | null;
  lineExchangeRate: string | null;
  rateType: EExchangeRateType | null;
  rateBankId: string | null;
  /** The row of the rate table it was taken from; `null` for a rate typed from the voucher. */
  exchangeRateId: string | null;
  /** Why the book rate differs from the one the server computes. */
  rateOverrideReason: string | null;
}

/** Bảng 4.2b. The order of the lines in the list is their `lineNo`, from 1. */
export interface IJournalEntryLineInput
  extends IJournalLineDimensionsInput, IJournalLineCurrencyInput {
  /** On a line already saved: it is changed in place. Without one, the line is new. */
  id?: string;
  /** With `EJournalEntryInputMode.Pair`, the pair the line is of; `null` otherwise. */
  pairNo: number | null;
  accountId: string;
  /**
   * One of the two is 0. On a line with a foreign amount the server works the dong out again: what
   * is sent only says which side it is (QT-15 i).
   */
  debit: number;
  credit: number;
  /** Empty: the description of the entry stands for it. */
  description: string | null;
}

export interface IJournalAttachmentInput {
  storedFileId: string;
  purpose: EJournalAttachmentPurpose;
  fileCategory: string | null;
  note: string | null;
}

/** An indicator the author chose for a cash line before posting (Bảng 4.2b row 18). */
export interface ICashFlowOverrideInput {
  lineNo: number;
  groupNo: number;
  indicatorId: string;
}

/** Bảng 4.2a and 4.2b: a whole entry, as the form holds it. */
export interface IJournalEntryInput {
  postingDate: string;
  documentDate: string | null;
  documentTypeId: string | null;
  documentNumberSource: EDocumentNumberSource;
  /** Typed by the user; `null` when the system gives it. */
  documentNumber: string | null;
  /** The number the form showed, so that posting can say another one was given. */
  expectedDocumentNumber: string | null;
  description: string;
  currencyCode: string;
  exchangeRate: string;
  exchangeRateId: string | null;
  rateBankId: string | null;
  templateId: string | null;
  inputMode: EJournalEntryInputMode;
  lines: IJournalEntryLineInput[];
  attachments: IJournalAttachmentInput[];
  cashFlowOverrides: ICashFlowOverrideInput[];
}

/** `POST /journal-entries`, with an `Idempotency-Key` header. */
export interface ICreateJournalEntryInput extends IJournalEntryInput {
  copiedFromEntryId?: string;
  copyKind?: EJournalEntryCopyKind;
  /** "Lưu và ghi sổ": saves, then posts. */
  post?: boolean;
}

/**
 * `PUT /journal-entries/:id`. The whole entry is sent: a saved line that is not in the list is
 * deleted. Of a reversal, only the posting date, the basis and the files change.
 */
export interface IUpdateJournalEntryInput extends IJournalEntryInput {
  version: number;
  reversalBasis?: string;
  post?: boolean;
}

/** The body of the routes that only act on the entry as it was read: delete, post. */
export interface IJournalEntryVersionInput {
  version: number;
}

/** A line as the API returns it. */
export interface IJournalEntryLine {
  id: string;
  lineNo: number;
  pairNo: number | null;
  account: ICodedRef;
  debit: number;
  credit: number;
  partner: ICodedRef | null;
  employee: ICodedRef | null;
  department: ICodedRef | null;
  expenseItem: ICodedRef | null;
  project: ICodedRef | null;
  projectItem: ICodedRef | null;
  fundSource: ICodedRef | null;
  dueDate: string | null;
  foreignAmount: string | null;
  lineExchangeRate: string | null;
  rateType: EExchangeRateType | null;
  rateBank: ICodedRef | null;
  exchangeRateId: string | null;
  rateDate: string | null;
  /** The book rate the server computed when the line was saved. */
  suggestedBookRate: string | null;
  rateOverrideReason: string | null;
  description: string | null;
  /** The accounts of the other side, such as "1121, 331" (QT-16). */
  contraAccountText: string;
  /** "Đã cộng phần làm tròn" (QT-03 e). */
  roundingAdjusted: boolean;
}

export interface IJournalAttachment {
  id: string;
  storedFileId: string;
  fileName: string;
  byteSize: number;
  purpose: EJournalAttachmentPurpose;
  fileCategory: string | null;
  note: string | null;
  attachedBy: IUserRef;
  attachedAt: string;
  version: number;
}

/** A cash line before it is saved, as the form shows it. */
export interface ICashFlowLinePreview {
  lineNo: number;
  groupNo: number;
  partNo: number;
  direction: ECashFlowDirection;
  amount: number;
  contraAccountText: string;
  classification: ECashFlowClassification;
  /** `null` unless `classification` is `CLASSIFIED`. */
  indicator: ICodedRef | null;
  source: ECashFlowIndicatorSource;
}

export interface ICashFlowLine extends ICashFlowLinePreview {
  id: string;
  version: number;
}

/** An entry with all it holds, as the routes that save and post it answer. */
export interface IJournalEntry {
  id: string;
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  origin: EJournalEntryOrigin;
  postingDate: string;
  documentDate: string | null;
  documentType: ICodedRef | null;
  documentNumber: string | null;
  expectedDocumentNumber: string | null;
  documentNumberSource: EDocumentNumberSource;
  description: string;
  currencyCode: string;
  exchangeRate: string;
  exchangeRateId: string | null;
  rateBank: ICodedRef | null;
  rateDate: string | null;
  template: ICodedRef | null;
  inputMode: EJournalEntryInputMode;
  /** Given when the entry is posted, such as "BT-2027-00001". */
  entryNumber: string | null;
  totalAmount: number;
  reversesEntryId: string | null;
  reversalBasis: string | null;
  copiedFromEntryId: string | null;
  copyKind: EJournalEntryCopyKind | null;
  revisionCount: number;
  version: number;
  createdBy: IUserRef;
  createdAt: string;
  updatedBy: IUserRef | null;
  updatedAt: string;
  postedBy: IUserRef | null;
  postedAt: string | null;
  cancelledBy: IUserRef | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  lines: IJournalEntryLine[];
  attachments: IJournalAttachment[];
  cashFlowLines: ICashFlowLine[];
  /** Empty: the entry needs no file, or has one. Otherwise it shows "Thiếu tệp". */
  missingAttachmentReasons: EMissingAttachmentReason[];
}

/**
 * How the second step of "Lưu và ghi sổ" went. When it failed the entry is saved all the same, as a
 * draft, and the request still succeeds.
 */
export interface IJournalPostResult {
  posted: boolean;
  /** Why it was not posted; `null` when it was. */
  code: EApiErrorCode | null;
  /** The list, when `code` is `JOURNAL_ENTRY_POST_BLOCKED`. */
  issues: IJournalIssue[];
}

/** The answer of the two routes that save a draft. */
export interface ISavedJournalEntry {
  entry: IJournalEntry;
  /** What is still missing to post it. All are warnings: an error would have refused the save. */
  issues: IJournalIssue[];
  notices: IJournalNotice[];
  /** Only when the request asked to post as well. */
  postResult: IJournalPostResult | null;
}

/** The answer of `POST /journal-entries/:id/post`. */
export interface IPostedJournalEntry {
  entry: IJournalEntry;
  notices: IJournalNotice[];
}

/** What the server works out of one line while the form is being filled. */
export interface IJournalLinePreview {
  lineNo: number;
  debit: number;
  credit: number;
  contraAccountText: string;
  suggestedBookRate: string | null;
  roundingAdjusted: boolean;
}

/** `POST /journal-entries/validate`: what saving would find. Nothing is saved. */
export interface IJournalEntryPreview {
  issues: IJournalIssue[];
  lines: IJournalLinePreview[];
  cashFlowLines: ICashFlowLinePreview[];
  missingAttachmentReasons: EMissingAttachmentReason[];
}

/** A field a copy leaves empty: what it pointed to is no longer in use. */
export interface IClearedJournalField {
  /** `null` for a field of the entry itself. */
  lineNo: number | null;
  field: string;
}

/** The line of a copy: not saved, so without what saving gives it. */
export type TJournalEntryCopyLine = Omit<
  IJournalEntryLine,
  'id' | 'suggestedBookRate' | 'contraAccountText' | 'roundingAdjusted'
>;

/**
 * `GET /journal-entries/:id/copy-template` (QT-77): the form filled from another entry. Dated today,
 * with today's rates, without a number and without files. Nothing is created until it is saved.
 */
export interface IJournalEntryCopy extends Pick<
  IJournalEntry,
  | 'postingDate'
  | 'documentDate'
  | 'documentType'
  | 'description'
  | 'currencyCode'
  | 'exchangeRate'
  | 'exchangeRateId'
  | 'rateBank'
  | 'rateDate'
  | 'template'
  | 'inputMode'
> {
  copiedFromEntryId: string;
  copyKind: EJournalEntryCopyKind;
  lines: TJournalEntryCopyLine[];
  clearedFields: IClearedJournalField[];
}

export interface INextDocumentNumberQuery {
  documentTypeId: string;
  documentDate: string;
}

/** `GET /journal-entries/next-document-number` (QT-10). */
export interface INextDocumentNumber {
  /** `null` when no numbering rule is in force on that date: the user types the number. */
  number: string | null;
  /** The cycle the number is of: `2027`, `2027-03` or `ALL`. */
  cycleKey: string | null;
  /** The cycle is closed (QT-10 g): posting would be refused. */
  sequenceClosed: boolean;
  lastIssuedNumber: string | null;
}

/** At least one of the three. */
export interface IPostingSuggestionQuery {
  description?: string;
  partnerId?: string;
  expenseItemId?: string;
}

export const EPostingSuggestionKind = {
  /** A pair of accounts of entries already posted. */
  History: 'HISTORY',
  /** A "nghiệp vụ mẫu" of FIN-02. */
  Template: 'TEMPLATE',
} as const;

export type EPostingSuggestionKind =
  (typeof EPostingSuggestionKind)[keyof typeof EPostingSuggestionKind];

export interface IHistoryPostingSuggestion {
  kind: typeof EPostingSuggestionKind.History;
  debitAccount: ICodedRef;
  creditAccount: ICodedRef;
  useCount: number;
  lastUsedAt: string;
}

export interface ITemplatePostingSuggestion {
  kind: typeof EPostingSuggestionKind.Template;
  template: ICodedRef;
  lines: { debitAccount: ICodedRef; creditAccount: ICodedRef }[];
}

export type TPostingSuggestion = IHistoryPostingSuggestion | ITemplatePostingSuggestion;

/** QT-43: the form shows five suggestions at most. */
export const POSTING_SUGGESTIONS_MAX = 5;

/** `GET /journal-entries/posting-suggestions` (QT-41 to QT-43). */
export interface IPostingSuggestions {
  suggestions: TPostingSuggestion[];
  /** The item used last for the same partner, or else for the same description. */
  lastExpenseItem: ICodedRef | null;
}

export interface IBookRateQuery {
  fundSourceId: string;
  postingDate: string;
  /** The posted entry being amended: its own lines do not count. */
  excludeEntryId?: string;
}

/** `GET /journal-entries/book-rate`: the book rate of a fund source, with what it comes from. */
export interface IBookRate {
  /** `null` when the fund source holds no foreign currency on that date. */
  rate: string | null;
  foreignBalance: string;
  /** In dong. Negative when the fund source is overdrawn. */
  balance: number;
}

/** `POST /journal-entries/attachments/upload`: a file kept, to attach when the entry is saved. */
export interface IUploadedJournalFile {
  storedFileId: string;
  fileName: string;
  byteSize: number;
  /** A file of the same content the company already has: warned about, not refused (FIN-21 QT-16). */
  duplicateOf: { storedFileId: string; fileName: string } | null;
}

/** The name of the file part in the multipart body of the upload. */
export const JOURNAL_ATTACHMENT_FILE_FIELD = 'file';
export const JOURNAL_ATTACHMENT_MAX_BYTES = 20 * 1024 * 1024;
