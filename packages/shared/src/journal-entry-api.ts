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
  ICashLinePlace,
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
import { JOURNAL_LINES_MAX } from './journal-entry';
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

/**
 * The foreign-currency part of a line, typed next to its dong. Every field is `null` on a line in
 * dong. The rate is not sent: the server works it out of the two amounts (`computeLineRate`).
 */
export interface IJournalLineCurrencyInput {
  foreignAmount: string | null;
  rateType: EExchangeRateType | null;
}

/** Bảng 4.2b. The order of the lines in the list is their `lineNo`, from 1. */
export interface IJournalEntryLineInput
  extends IJournalLineDimensionsInput, IJournalLineCurrencyInput {
  /** On a line already saved: it is changed in place. Without one, the line is new. */
  id?: string;
  /** With `EJournalEntryInputMode.Pair`, the pair the line is of; `null` otherwise. */
  pairNo: number | null;
  accountId: string;
  /** One of the two is 0. */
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

/**
 * An indicator the author chose for a cash line before posting (Bảng 4.2b row 18). The cash line is
 * named as the form was shown it, and found again with `matchCashFlowChoices`.
 */
export interface ICashFlowOverrideInput extends ICashLinePlace {
  lineNo: number;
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
  /** One for the whole entry. Each foreign-currency line has its own rate, the entry has none. */
  currencyCode: string;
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
  /**
   * Saves this content over the draft of another one the key has made, at the version the caller
   * knows it at. Left out, that is refused (`JOURNAL_ENTRY_ALREADY_MADE`): of two saves of a form the
   * older may be the last to arrive.
   */
  replacesVersion?: number;
}

/**
 * `PUT /journal-entries/:id`. The whole entry is sent: a saved line that is not in the list is
 * deleted.
 */
export interface IUpdateJournalEntryInput extends IJournalEntryInput {
  version: number;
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
  /** The dong over the foreign amount; `null` without one, or at 0. */
  lineExchangeRate: string | null;
  rateType: EExchangeRateType | null;
  /**
   * On the credit of a foreign-currency cash account at the book rate: the rate the dong were filled
   * in at when the line was saved. `null` elsewhere, and when the fund source held too little.
   */
  suggestedBookRate: string | null;
  /** Only on lines saved while the rate was typed: why it was not the book rate. */
  rateOverrideReason: string | null;
  description: string | null;
  /**
   * Whether its cost is deductible (FIN-02, "Dấu được trừ"): what it was when the entry was posted;
   * what its expense item, or the cost type of its sub-item, says now on a draft. `null` for a line
   * that is no cost.
   */
  isDeductible: boolean | null;
  /** The accounts of the other side, such as "1121, 331" (QT-16). */
  contraAccountText: string;
  /** Only on lines saved while the dong were worked out: this one took the odd dong. */
  roundingAdjusted: boolean;
  /**
   * A payroll line read by someone who may not see salaries: `employee` is `null`, and the page says
   * the name is hidden.
   */
  payrollMasked: boolean;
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
  /**
   * The rate typed for the whole entry while the form had a box for it; 1 on every entry saved
   * since. The rates are on the lines.
   */
  exchangeRate: string;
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

/** The body of `POST /journal-entries/validate`. */
export interface IPreviewJournalEntryInput extends IJournalEntryInput {
  /**
   * The draft the form edits, checked as its save is: by where it came from and what it had. Left
   * out, the entry is a new one made by hand.
   */
  entryId?: string;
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

/**
 * The line of a copy: not saved, so without what saving gives it. Its due date is always `null`: the
 * form works it out again on the new date, as for a line typed anew.
 */
export type TJournalEntryCopyLine = Omit<
  IJournalEntryLine,
  | 'id'
  | 'account'
  | 'suggestedBookRate'
  | 'isDeductible'
  | 'contraAccountText'
  | 'roundingAdjusted'
  | 'payrollMasked'
> & {
  /** `null`, and named in `clearedFields`, once no line may be written to it. */
  account: ICodedRef | null;
};

/**
 * `GET /journal-entries/:id/copy-template` (QT-77): the form filled from another entry. Dated today,
 * without a number and without files. Nothing is created until it is saved.
 */
export interface IJournalEntryCopy extends Pick<
  IJournalEntry,
  | 'postingDate'
  | 'documentDate'
  | 'documentType'
  | 'description'
  | 'currencyCode'
  | 'exchangeRate'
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

/** Not the limit of "Diễn giải": once that one is lowered, an older entry may still hold more. */
export const POSTING_SUGGESTION_TEXT_MAX_LENGTH = 500;

/** At least one of the three. */
export interface IPostingSuggestionQuery {
  /** At most `POSTING_SUGGESTION_TEXT_MAX_LENGTH`. */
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

/**
 * Ours: two partners a line at most, the one it has and the one its due date was filled in for.
 */
export const PARTNER_TERMS_MAX = 2 * JOURNAL_LINES_MAX;

/** Body of `POST /journal-entries/partner-terms`, a read: an entry can name hundreds of partners. */
export interface IPartnerTermsInput {
  /** At most `PARTNER_TERMS_MAX`. */
  partnerIds: string[];
}

/**
 * What applies to a partner on a line of the working company (FIN-03 QT-09, QT-10 a): the days of
 * credit the company set, else those of the partner; `null` where neither has any. A partner that
 * is no longer there is left out of the answer.
 */
export interface IPartnerTerms {
  partnerId: string;
  receivableCreditDays: number | null;
  payableCreditDays: number | null;
  /**
   * The account a line without one is filled in with when the partner is chosen. `null` leaves it
   * to the author: the partner is both a customer and a supplier, or its account takes no line at
   * the company.
   */
  defaultAccountId: string | null;
}

/** `GET /journal-entries/book-rate`: the book rate of a fund source, with what it comes from. */
export interface IBookRate {
  /** `null` when the fund source holds no foreign currency on that date. */
  rate: string | null;
  foreignBalance: string;
  /** In dong. Negative when the fund source is overdrawn. */
  balance: number;
}

/** `POST /journal-entries/attachments/upload`: the answer every upload route gives. */
export type { IUploadedStoredFile as IUploadedJournalFile } from './stored-file';

/** The name of the file part in the multipart body of the upload. */
export const JOURNAL_ATTACHMENT_FILE_FIELD = 'file';
export const JOURNAL_ATTACHMENT_MAX_BYTES = 20 * 1024 * 1024;

/** The most files one request attaches, or names as the basis of a reversal. */
export const JOURNAL_FILES_PER_REQUEST_MAX = 20;
