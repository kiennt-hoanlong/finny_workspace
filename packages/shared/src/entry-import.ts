/**
 * FIN-13 UC 4.17, "Bút toán nhập bù": the journal of the old MISA books in an Excel file, each row a
 * pair of a debit and a credit. The rows of one document number make one draft entry.
 *
 * What the check of a file finds comes as a code, the row it is in and what its sentence quotes; the
 * page words it from the locale files. A date is `YYYY-MM-DD`, a month `YYYY-MM`.
 */
import { JOURNAL_LINES_MAX } from './journal-entry';

import type { IApiErrorDetail } from './api-response';
import type { TJournalIssueParam } from './journal-entry';

/** "Đúng 10.000 dòng vẫn nhập được", the header row left out. */
export const ENTRY_IMPORT_MAX_ROWS = 10_000;
/** The browser checks it before the file is sent, the server after. */
export const ENTRY_IMPORT_MAX_FILE_BYTES = 10 * 1024 * 1024;
/** The rows of one entry: each is two of its `JOURNAL_LINES_MAX` lines. */
export const ENTRY_IMPORT_MAX_ROWS_PER_ENTRY = JOURNAL_LINES_MAX / 2;

export const EEntryImportColumn = {
  DocumentDate: 'documentDate',
  DocumentNumber: 'documentNumber',
  VoucherType: 'voucherType',
  Description: 'description',
  MisaDebitAccount: 'misaDebitAccount',
  MisaCreditAccount: 'misaCreditAccount',
  DebitAccount: 'debitAccount',
  CreditAccount: 'creditAccount',
  Amount: 'amount',
  DebitParty: 'debitParty',
  CreditParty: 'creditParty',
  DebitFundSource: 'debitFundSource',
  CreditFundSource: 'creditFundSource',
  Department: 'department',
  ExpenseItem: 'expenseItem',
  Currency: 'currency',
  ForeignAmount: 'foreignAmount',
  DueDate: 'dueDate',
  PostingDate: 'postingDate',
} as const;

export type EEntryImportColumn = (typeof EEntryImportColumn)[keyof typeof EEntryImportColumn];

export interface IEntryImportTemplateColumn {
  column: EEntryImportColumn;
  /** The name a file is read by, and the one the sentences quote: Vietnamese on every screen. */
  header: string;
  /** Every row must have it ("Bắt buộc: Có"). */
  isRequired?: boolean;
  /** The first template did not have it: a file without the column reads as if it were empty. */
  mayBeMissing?: boolean;
}

/** The 19 columns of the template, in their order. */
export const ENTRY_IMPORT_TEMPLATE_COLUMNS: readonly IEntryImportTemplateColumn[] = [
  { column: EEntryImportColumn.DocumentDate, header: 'Ngày chứng từ', isRequired: true },
  { column: EEntryImportColumn.DocumentNumber, header: 'Số chứng từ' },
  { column: EEntryImportColumn.VoucherType, header: 'Loại chứng từ' },
  { column: EEntryImportColumn.Description, header: 'Diễn giải' },
  { column: EEntryImportColumn.MisaDebitAccount, header: 'Tài khoản Nợ', isRequired: true },
  { column: EEntryImportColumn.MisaCreditAccount, header: 'Tài khoản Có', isRequired: true },
  { column: EEntryImportColumn.DebitAccount, header: 'Tài khoản Finny Nợ' },
  { column: EEntryImportColumn.CreditAccount, header: 'Tài khoản Finny Có' },
  { column: EEntryImportColumn.Amount, header: 'Số tiền', isRequired: true },
  { column: EEntryImportColumn.DebitParty, header: 'Đối tượng Nợ' },
  { column: EEntryImportColumn.CreditParty, header: 'Đối tượng Có' },
  { column: EEntryImportColumn.DebitFundSource, header: 'Nguồn tiền Nợ' },
  { column: EEntryImportColumn.CreditFundSource, header: 'Nguồn tiền Có' },
  { column: EEntryImportColumn.Department, header: 'Phòng ban' },
  { column: EEntryImportColumn.ExpenseItem, header: 'Hạng mục chi phí' },
  { column: EEntryImportColumn.Currency, header: 'Loại tiền' },
  { column: EEntryImportColumn.ForeignAmount, header: 'Số tiền nguyên tệ' },
  { column: EEntryImportColumn.DueDate, header: 'Hạn thanh toán', mayBeMissing: true },
  { column: EEntryImportColumn.PostingDate, header: 'Ngày hạch toán', mayBeMissing: true },
];

/** Why nothing of a file is taken in (2a). One at a time: the first found. */
export const EEntryImportFileIssueCode = {
  NotOneSheet: 'NOT_ONE_SHEET',
  /** `columns`: the headers it lacks, in the order of the template. */
  ColumnsMissing: 'COLUMNS_MISSING',
  /** `column`: the header two columns have. Which one to read is not for Finny to guess. */
  ColumnRepeated: 'COLUMN_REPEATED',
  /** `rowCount`. */
  TooManyRows: 'TOO_MANY_ROWS',
  NoRows: 'NO_ROWS',
} as const;

export type EEntryImportFileIssueCode =
  (typeof EEntryImportFileIssueCode)[keyof typeof EEntryImportFileIssueCode];

export type TEntryImportParams = Record<string, TJournalIssueParam>;

/** The one of `details` of `ENTRY_IMPORT_FILE_INVALID`. */
export interface IEntryImportFileIssue extends IApiErrorDetail {
  code: EEntryImportFileIssueCode;
  params: TEntryImportParams;
}

/** Something the check says of one row of the file. */
export interface IEntryImportFinding<TCode extends string> {
  /** As Excel numbers it: the header is row 1. */
  rowNo: number;
  code: TCode;
  /** What the sentence quotes; the comment of each code names them. */
  params: TEntryImportParams;
}

/** "Lý do bỏ qua chứng từ": every row of the document is left out, the others are taken in. */
export const EEntryImportFaultCode = {
  /** The cell shows an error of Excel. `column`: its header, `error`: "#N/A". */
  CellInError: 'CELL_IN_ERROR',
  /** The cell has a formula, and the file does not say what it comes to. `column`: its header. */
  FormulaWithoutValue: 'FORMULA_WITHOUT_VALUE',
  /** 2b: empty, or not a day written dd/mm/yyyy. */
  DocumentDateInvalid: 'DOCUMENT_DATE_INVALID',
  /** 2b: the posting date is empty, so this day is it. `date`, `from`, `to`. */
  DocumentDateOutOfRange: 'DOCUMENT_DATE_OUT_OF_RANGE',
  /** 2b. */
  PostingDateInvalid: 'POSTING_DATE_INVALID',
  /** 2b. `date`, `from`, `to`. */
  PostingDateOutOfRange: 'POSTING_DATE_OUT_OF_RANGE',
  /** 2c. `period`: its month. */
  PeriodLocked: 'PERIOD_LOCKED',
  /** 2c. `date`. */
  PeriodNotFound: 'PERIOD_NOT_FOUND',
  /** 2q. `length`, `max`. */
  DocumentNumberTooLong: 'DOCUMENT_NUMBER_TOO_LONG',
  /** 2q. `length`, `max`. */
  DescriptionTooLong: 'DESCRIPTION_TOO_LONG',
  /** As 2q. `length`, `max`. */
  MisaAccountTooLong: 'MISA_ACCOUNT_TOO_LONG',
  /** 2q. `length`, `max`. */
  FundSourceTooLong: 'FUND_SOURCE_TOO_LONG',
  /** 2d: not above 0, or not whole dong. */
  AmountInvalid: 'AMOUNT_INVALID',
  /** 2q. `digits`, `max`. */
  AmountTooLong: 'AMOUNT_TOO_LONG',
  /** Negative, or not a number. `value`: the cell. */
  ForeignAmountInvalid: 'FOREIGN_AMOUNT_INVALID',
  /** 2q. `value`: the amount, a dot before its decimals. `decimals`, `max`. */
  ForeignAmountTooManyDecimals: 'FOREIGN_AMOUNT_TOO_MANY_DECIMALS',
  /** 2q. `digits` before the decimals, `max`. */
  ForeignAmountTooLong: 'FOREIGN_AMOUNT_TOO_LONG',
  /** Its rows make an entry of more lines than one may have. `rowCount`, `max`. */
  TooManyRows: 'TOO_MANY_ROWS',
  /** 2j after 2e. `misaAccountCode`. */
  MisaAccountUnmapped: 'MISA_ACCOUNT_UNMAPPED',
  /** 2j after 2e: the cell of the old account is empty. `side`: an `EEntrySide`. */
  MisaAccountMissing: 'MISA_ACCOUNT_MISSING',
  /** 2j after 2g. `accountCode`. */
  AccountUnusable: 'ACCOUNT_UNUSABLE',
  /** 2j after 2h. `accountCode`. */
  SameAccount: 'SAME_ACCOUNT',
} as const;

export type EEntryImportFaultCode =
  (typeof EEntryImportFaultCode)[keyof typeof EEntryImportFaultCode];

export type TEntryImportFault = IEntryImportFinding<EEntryImportFaultCode>;

/**
 * "Chọn tài khoản trên màn hình kiểm": the row goes in once its account is chosen. Left without a
 * choice, its document is skipped with the fault of the same name (2j).
 */
export const EEntryImportAskCode = {
  /** 2e: the lookup table gives the old account no Finny account that takes a line. */
  MisaAccountUnmapped: EEntryImportFaultCode.MisaAccountUnmapped,
  /** 2e: neither the old account nor the Finny one is given. */
  MisaAccountMissing: EEntryImportFaultCode.MisaAccountMissing,
  /** 2g: the Finny account given takes no line. */
  AccountUnusable: EEntryImportFaultCode.AccountUnusable,
  /** 2h: one account on both sides, with the same party and the same fund source. */
  SameAccount: EEntryImportFaultCode.SameAccount,
} as const;

export type EEntryImportAskCode = (typeof EEntryImportAskCode)[keyof typeof EEntryImportAskCode];

/** "Chỉ nhắc", but for a number the books have already (`IEntryImportDuplicate`). */
export const EEntryImportReminderCode = {
  /** 2i. `accountCode`, `misaAccountCode`. */
  AccountNotInLookup: 'ACCOUNT_NOT_IN_LOOKUP',
  // 1426-q5: the one cell of the row fills the box of both sides. `debitAccountCode`,
  // `creditAccountCode`, and what they both get: `departmentCode`, or `name` of the expense item.
  DepartmentOnBothSides: 'DEPARTMENT_ON_BOTH_SIDES',
  ExpenseItemOnBothSides: 'EXPENSE_ITEM_ON_BOTH_SIDES',
  // 2l: rows of one number that differ make an entry each. `documentNumber`, `value`, then
  // `firstRowNo` and `firstValue` of the row they are compared with; `null` for an empty cell.
  /** The values are the names of the types. */
  VoucherTypeDiffers: 'VOUCHER_TYPE_DIFFERS',
  DocumentDateDiffers: 'DOCUMENT_DATE_DIFFERS',
  PostingDateDiffers: 'POSTING_DATE_DIFFERS',
  CurrencyDiffers: 'CURRENCY_DIFFERS',
} as const;

export type EEntryImportReminderCode =
  (typeof EEntryImportReminderCode)[keyof typeof EEntryImportReminderCode];

export type TEntryImportReminder = IEntryImportFinding<EEntryImportReminderCode>;

/**
 * "Đánh dấu dòng thiếu": the draft is made, and the row is marked until somebody completes it. Every
 * one but the two of the due date keeps the entry from being posted.
 */
export const EEntryImportMarkCode = {
  /** 2m. */
  DocumentNumberMissing: 'DOCUMENT_NUMBER_MISSING',
  VoucherTypeMissing: 'VOUCHER_TYPE_MISSING',
  /** 2m. `name`. */
  VoucherTypeUnusable: 'VOUCHER_TYPE_UNUSABLE',
  // 2n: the cell of a dimension the account asks for is empty. `accountCode`; the first three name
  // the column of a `side` too.
  PartyMissing: 'PARTY_MISSING',
  /** The account takes employees only. */
  EmployeeMissing: 'EMPLOYEE_MISSING',
  FundSourceMissing: 'FUND_SOURCE_MISSING',
  DepartmentMissing: 'DEPARTMENT_MISSING',
  ExpenseItemMissing: 'EXPENSE_ITEM_MISSING',
  /** 2o. `partyCode`. */
  PartyUnusable: 'PARTY_UNUSABLE',
  /** 2o: the code is not one of an employee. `accountCode`. */
  EmployeeRequired: 'EMPLOYEE_REQUIRED',
  /** 2o. `fundSourceCode`. */
  FundSourceUnusable: 'FUND_SOURCE_UNUSABLE',
  /** 2o. `fundSourceCode`, `accountCode`. */
  FundSourceOfOtherAccount: 'FUND_SOURCE_OF_OTHER_ACCOUNT',
  /**
   * Its money, `fundSourceCurrency`, is neither dong nor that of the entry, `currencyCode`.
   * `fundSourceCode`.
   */
  FundSourceOfOtherCurrency: 'FUND_SOURCE_OF_OTHER_CURRENCY',
  /** 2o. `departmentCode`. */
  DepartmentUnusable: 'DEPARTMENT_UNUSABLE',
  /** 2o. `name`. */
  ExpenseItemUnusable: 'EXPENSE_ITEM_UNUSABLE',
  /** 2p. `currencyCode`: as typed. The entry is made in dong. */
  CurrencyUnusable: 'CURRENCY_UNUSABLE',
  /** 2p: an account of foreign cash, and the cell of the currency is empty. `accountCode`. */
  CurrencyMissing: 'CURRENCY_MISSING',
  /** 2p: an account of foreign cash in dong. `accountCode`. */
  CurrencyIsDong: 'CURRENCY_IS_DONG',
  /** 2p. `accountCode`, `currencyCode`. */
  ForeignAmountMissing: 'FOREIGN_AMOUNT_MISSING',
  /** 2r. */
  DueDateInvalid: 'DUE_DATE_INVALID',
  /** 2r. `dueDate`, `documentDate`. */
  DueDateBeforeDocumentDate: 'DUE_DATE_BEFORE_DOCUMENT_DATE',
} as const;

export type EEntryImportMarkCode = (typeof EEntryImportMarkCode)[keyof typeof EEntryImportMarkCode];

export type TEntryImportMark = IEntryImportFinding<EEntryImportMarkCode>;
