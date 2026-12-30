/**
 * FIN-13 UC 4.16: what the routes of the catch-up payroll imports ("Lương nhập bù") take and
 * answer. Amounts in dong are whole numbers. A month is `YYYY-MM`, a day `YYYY-MM-DD`, an instant
 * an ISO string.
 *
 * QT-59 d: who may not see what each person is paid gets every amount as `null`, and so the
 * employee of an entry, with `payrollMasked: true` on the same record.
 */
import type { IApiErrorDetail } from './api-response';
import type { EJournalEntryStatus, IJournalIssue, TJournalIssueParam } from './journal-entry';
import type { ICodedRef } from './partner';
import type { EPayrollImportStatus } from './payroll-import';
import type { IUserRef } from './user';

/** QT-82 c: a file of at most 5 MB. The browser checks it before the file is sent, the server after. */
export const PAYROLL_IMPORT_MAX_FILE_BYTES = 5 * 1024 * 1024;
/** QT-82 c: "Đúng 5.000 dòng vẫn nhập được", the header row left out. */
export const PAYROLL_IMPORT_MAX_ROWS = 5_000;

/**
 * The parts of the multipart body of `POST /payroll-imports`: the file, its month, and an account
 * id under each name of `EPayrollImportAccount`.
 */
export const PAYROLL_IMPORT_FILE_FIELD = 'file';
export const PAYROLL_IMPORT_MONTH_FIELD = 'salaryMonth';

/**
 * "Tám ô tài khoản" of the form, in its order: where the entries of the file write what is owed to
 * the employee, held back from their pay and paid in by the company. An account left out of the
 * body is the one of `PAYROLL_IMPORT_ACCOUNT_DEFAULTS`.
 */
export const EPayrollImportAccount = {
  /** "Tài khoản lương phải trả". */
  Payable: 'payableAccountId',
  /** "Tài khoản BHXH". */
  SocialInsurance: 'socialInsuranceAccountId',
  /** "Tài khoản BHYT". */
  HealthInsurance: 'healthInsuranceAccountId',
  /** "Tài khoản BHTN". */
  UnemploymentInsurance: 'unemploymentInsuranceAccountId',
  /** "Tài khoản kinh phí công đoàn". */
  UnionFee: 'unionFeeAccountId',
  /** "Tài khoản thuế thu nhập cá nhân". */
  IncomeTax: 'incomeTaxAccountId',
  /** "Tài khoản tạm ứng". */
  Advance: 'advanceAccountId',
  /** "Tài khoản khoản trừ khác". */
  OtherReceivable: 'otherReceivableAccountId',
} as const;

export type EPayrollImportAccount =
  (typeof EPayrollImportAccount)[keyof typeof EPayrollImportAccount];

export const PAYROLL_IMPORT_ACCOUNTS: readonly EPayrollImportAccount[] =
  Object.values(EPayrollImportAccount);

/**
 * The code each box is filled in with. 334 takes no line of its own: 3341 under it is the one for
 * employees.
 */
export const PAYROLL_IMPORT_ACCOUNT_DEFAULTS: Readonly<Record<EPayrollImportAccount, string>> = {
  [EPayrollImportAccount.Payable]: '3341',
  [EPayrollImportAccount.SocialInsurance]: '3383',
  [EPayrollImportAccount.HealthInsurance]: '3384',
  [EPayrollImportAccount.UnemploymentInsurance]: '3386',
  [EPayrollImportAccount.UnionFee]: '3382',
  [EPayrollImportAccount.IncomeTax]: '3335',
  [EPayrollImportAccount.Advance]: '141',
  [EPayrollImportAccount.OtherReceivable]: '1388',
};

/** "Lý do" of "Hủy lần nhập" (QT-82 g). Every entry it cancels keeps it too, in its own column. */
export const PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH = 1000;

/** A salary month, as the API takes and answers it: `2026-09`. */
export const SALARY_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Bảng 4.16a: the 17 columns of the template, in their order. */
export const EPayrollImportColumn = {
  EmployeeCode: 'employeeCode',
  SalaryMonth: 'salaryMonth',
  Salary: 'salary',
  Allowance: 'allowance',
  EmployeeSocialInsurance: 'employeeSocialInsurance',
  EmployeeHealthInsurance: 'employeeHealthInsurance',
  EmployeeUnemploymentInsurance: 'employeeUnemploymentInsurance',
  PersonalIncomeTax: 'personalIncomeTax',
  NetPay: 'netPay',
  ExpenseAccount: 'expenseAccount',
  CompanySocialInsurance: 'companySocialInsurance',
  CompanyHealthInsurance: 'companyHealthInsurance',
  CompanyUnemploymentInsurance: 'companyUnemploymentInsurance',
  UnionFee: 'unionFee',
  AdvanceDeduction: 'advanceDeduction',
  OtherDeduction: 'otherDeduction',
  Department: 'department',
} as const;

export type EPayrollImportColumn = (typeof EPayrollImportColumn)[keyof typeof EPayrollImportColumn];

/** The columns that hold an amount, in the order of the template: the ones a total is kept of. */
export const PAYROLL_IMPORT_AMOUNT_COLUMNS = [
  EPayrollImportColumn.Salary,
  EPayrollImportColumn.Allowance,
  EPayrollImportColumn.EmployeeSocialInsurance,
  EPayrollImportColumn.EmployeeHealthInsurance,
  EPayrollImportColumn.EmployeeUnemploymentInsurance,
  EPayrollImportColumn.PersonalIncomeTax,
  EPayrollImportColumn.NetPay,
  EPayrollImportColumn.CompanySocialInsurance,
  EPayrollImportColumn.CompanyHealthInsurance,
  EPayrollImportColumn.CompanyUnemploymentInsurance,
  EPayrollImportColumn.UnionFee,
  EPayrollImportColumn.AdvanceDeduction,
  EPayrollImportColumn.OtherDeduction,
] as const;

export type TPayrollImportAmountColumn = (typeof PAYROLL_IMPORT_AMOUNT_COLUMNS)[number];

/** "Tổng theo cột của tệp" (UC 4.16 bước 4): each amount column, over the employees taken in. */
export type TPayrollColumnTotals = Record<TPayrollImportAmountColumn, number>;

/** What a sentence about a file quotes: the comment of each code names them. */
export type TPayrollImportParams = Record<string, TJournalIssueParam>;

/**
 * Why a row of the file was left out while the others were taken in (UC 4.16, 2b to 2g, 2i). `field`
 * is the column of the cell where a sentence names it.
 */
export const EPayrollImportSkipReason = {
  EmployeeCodeMissing: 'EMPLOYEE_CODE_MISSING',
  /** 2b: no employee of the company has the code. */
  EmployeeNotFound: 'EMPLOYEE_NOT_FOUND',
  /**
   * 2c: none of the rows of a code is taken in. `params.lineNos`: the other ones, the first ten of
   * them at most. `params.rowCount`: all the rows of the code, this one too.
   */
  EmployeeDuplicate: 'EMPLOYEE_DUPLICATE',
  /** Only of an import made before v0.4.0: gone before the month. They are taken in since. */
  EmployeeResigned: 'EMPLOYEE_RESIGNED',
  /** 2i: the employee has pay of the month already, as a draft or in the books. */
  EmployeeAlreadyPaid: 'EMPLOYEE_ALREADY_PAID',
  /** 2i: their entry of the month was reversed, and nothing was made in its place ("Lập lại"). */
  EntryReversed: 'ENTRY_REVERSED',
  MonthMissing: 'MONTH_MISSING',
  /** Not written mm/yyyy. `params.salaryMonth`: the cell as typed. */
  MonthInvalid: 'MONTH_INVALID',
  /** 2d. `params.salaryMonth`, `params.selectedMonth`: both `YYYY-MM`. */
  MonthMismatch: 'MONTH_MISMATCH',
  /** 2g: a salary that is not above 0, or an amount that is negative or not whole dong. `field`. */
  AmountInvalid: 'AMOUNT_INVALID',
  /** 2g: more digits than an amount takes. `field`, `params.digitCount`, `params.maxDigits`. */
  AmountTooLong: 'AMOUNT_TOO_LONG',
  /**
   * 2e. `params.netPay`: the cell. `params.expected`: what the other cells of the row come to. Both
   * are left out for who may not see what each person is paid.
   */
  NetPayMismatch: 'NET_PAY_MISMATCH',
  ExpenseAccountMissing: 'EXPENSE_ACCOUNT_MISSING',
  /** 2f: not a leaf account in use of the kind Chi phí or Tài sản. `params.accountCode`. */
  ExpenseAccountInvalid: 'EXPENSE_ACCOUNT_INVALID',
} as const;

export type EPayrollImportSkipReason =
  (typeof EPayrollImportSkipReason)[keyof typeof EPayrollImportSkipReason];

export interface IPayrollImportSkipReason {
  code: EPayrollImportSkipReason;
  field?: EPayrollImportColumn;
  params?: TPayrollImportParams;
}

/** A row of "Nhân viên bị bỏ qua". */
export interface IPayrollImportSkippedEmployee {
  /** The row of the file, as Excel numbers it: the header is row 1. */
  lineNo: number;
  /** As typed in the file; empty when the cell is. */
  employeeCode: string;
  /** From the employee record; `null` when the code has none, or the record has no title. */
  jobTitle: string | null;
  /** Everything wrong with the row: its employee, its month, its amounts, its account. */
  reasons: IPayrollImportSkipReason[];
  /**
   * For a tab opened before v0.4.0, which shows no import without it. Nothing reads it since: it
   * goes in the release after.
   */
  reason?: EPayrollImportSkipReason;
}

/** 2j, 2k: the draft is made without its department, and the row is marked until it has one. */
export const EPayrollImportMarkCode = {
  /** 2j: the expense account asks for a department and the cell is empty. `params.accountCode`. */
  DepartmentRequired: 'DEPARTMENT_REQUIRED',
  /**
   * 2k: no department in use has the code. `params.departmentCode`, left out when `payrollMasked`.
   */
  DepartmentInvalid: 'DEPARTMENT_INVALID',
} as const;

export type EPayrollImportMarkCode =
  (typeof EPayrollImportMarkCode)[keyof typeof EPayrollImportMarkCode];

/** A row of "Dòng cần bổ sung trước khi ghi sổ": its draft is not posted until it is completed. */
export interface IPayrollImportMark {
  entryId: string;
  /** The row of the file. */
  lineNo: number;
  /** `null` when `payrollMasked`: the entry it leads to is this one person's pay. */
  employeeCode: string | null;
  code: EPayrollImportMarkCode;
  params: TPayrollImportParams;
  /**
   * "Đã kiểm, bỏ dấu": the account does not ask for a department, so the line may stay without one
   * once somebody who may edit a draft says so.
   */
  canDismiss: boolean;
}

/** One import ("lần nhập"), as the list and every command answer it. */
export interface IPayrollImport {
  id: string;
  /** `YYYY-MM`. A month may have several imports: each employee is paid by one of them (2i). */
  salaryMonth: string;
  /** The file as uploaded, kept with the import (QT-82 i). */
  fileName: string;
  /** "Người nhập". */
  createdBy: IUserRef;
  /** "Thời điểm nhập". */
  createdAt: string;
  /** The employees taken in, one entry each. */
  employeeCount: number;
  /**
   * The employees of the file left out; no entry was made for them. Two rows of one code are one
   * employee, a row without a code is one too.
   */
  skippedCount: number;
  /** "Số bút toán": those still in the import, whatever their status. */
  entryCount: number;
  /** How many of them are drafts. A posted import that has any is "Đã ghi sổ một phần". */
  draftCount: number;
  status: EPayrollImportStatus;
  /** The debit total of its entries as they are now: a draft can still be edited. */
  totalAmount: number | null;
  payrollMasked: boolean;
  version: number;
}

/** `GET /payroll-imports/:id`. Its entries are a list of their own, by page. */
export interface IPayrollImportDetail extends IPayrollImport {
  /** Of the employees taken in, as the file has them. `null` when `payrollMasked`. */
  columnTotals: TPayrollColumnTotals | null;
  /**
   * "Tổng" under the entries: the same columns over the entries still in the import. `null` when
   * `payrollMasked`, and for an import made before v0.4.0 that lost a draft since.
   */
  entryTotals: IPayrollImportEntryAmounts | null;
  /** By row of the file. */
  skipped: IPayrollImportSkippedEmployee[];
  /** By row of the file, as the drafts are now. */
  marks: IPayrollImportMark[];
  /** "Tháng này đã có lương nhập bù, kiểm để tránh ghi hai lần": by a file of entries (UC 4.17). */
  hasEntryImport: boolean;
  postedBy: IUserRef | null;
  postedAt: string | null;
  cancelledBy: IUserRef | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

/** Query of `GET /payroll-imports`: newest import first, 50 a page. */
export interface IPayrollImportListQuery {
  page?: number;
}

/** Query of `GET /payroll-imports/:id/entries`: in the order of the employee codes, 50 a page. */
export interface IPayrollImportEntryListQuery {
  page?: number;
}

/**
 * What the file says of one employee: a correction of the draft leaves it as it is. An import made
 * before v0.4.0 kept neither `salary` nor `allowance`, only what they come to.
 */
export interface IPayrollImportEntryAmounts {
  salary: number | null;
  allowance: number | null;
  /** The three insurances held back from the employee. */
  employeeInsurance: number;
  personalIncomeTax: number;
  netPay: number;
}

/** An entry of an import: one employee's pay of the month (QT-82 e). */
export interface IPayrollImportEntry {
  id: string;
  /** Its row of the file; `null` for an import made before v0.4.0, which did not keep it. */
  lineNo: number | null;
  /** Given when the entry is posted. */
  entryNumber: string | null;
  /** The last day of the salary month. */
  postingDate: string;
  /** An entry of a posted import is amended, cancelled and reversed on its own (QT-82 g). */
  status: EJournalEntryStatus;
  employee: ICodedRef | null;
  /** "Lương tháng 07/2025". `null` for one that says whose pay it is, when `payrollMasked`. */
  description: string | null;
  /** `null` when `payrollMasked`. */
  amounts: IPayrollImportEntryAmounts | null;
  /** The debit total. */
  totalAmount: number | null;
  payrollMasked: boolean;
}

/**
 * The body of the routes that act on an import as it was read: post, delete. The version goes up
 * with everything that changes how many of its entries are drafts, one posted or deleted on its own
 * among them.
 */
export interface IPayrollImportVersionInput {
  version: number;
}

/** The body of `POST /payroll-imports/:id/cancel`. */
export interface ICancelPayrollImportInput extends IPayrollImportVersionInput {
  /** Required (QT-82 g), at most `PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH`. */
  reason: string;
}

/** The first and the last number given, in the order of the employee codes (QT-82 f). */
export interface IPayrollNumberRange {
  first: string;
  last: string;
}

/**
 * The answer of `POST /payroll-imports/:id/post`: at least one entry was posted. When none is, the
 * route answers `PAYROLL_IMPORT_POST_BLOCKED` with the same `issues` in its `details`.
 */
export interface IPostedPayrollImport {
  payrollImport: IPayrollImport;
  postedCount: number;
  entryNumbers: IPayrollNumberRange;
  /** Of the numbers Finny gave: `null` when every entry posted had one typed on it. */
  documentNumbers: IPayrollNumberRange | null;
  /**
   * 5a: what keeps the others drafts. Each names its entry (`entryId`), the employee
   * (`params.employeeCode`, `null` when `payrollMasked`) and the row of the file
   * (`params.fileLineNo`, `null` when not kept).
   */
  issues: IJournalIssue[];
}

/** The answer of `POST /payroll-imports/:id/cancel`. */
export interface ICancelledPayrollImport extends IPayrollImport {
  /** Those cancelled now: an entry cancelled or reversed before is passed over. */
  cancelledCount: number;
}

/**
 * Why nothing of a payroll file is taken in (UC 4.16, 2a). One at a time, the first found, in
 * `details` of `PAYROLL_IMPORT_FILE_INVALID`; nothing is saved.
 */
export const EPayrollFileIssueCode = {
  NotOneSheet: 'NOT_ONE_SHEET',
  /**
   * `params.columns`: the headers it lacks, in the order of the template. One that may be empty is
   * asked for too: without its column the amounts would be dropped without a word.
   */
  ColumnsMissing: 'COLUMNS_MISSING',
  /** `params.column`: the header two columns have. Which one to read is not for Finny to guess. */
  ColumnRepeated: 'COLUMN_REPEATED',
  /** `params.rowCount`. */
  TooManyRows: 'TOO_MANY_ROWS',
  NoRows: 'NO_ROWS',
} as const;

export type EPayrollFileIssueCode =
  (typeof EPayrollFileIssueCode)[keyof typeof EPayrollFileIssueCode];

export interface IPayrollFileIssue extends IApiErrorDetail {
  code: EPayrollFileIssueCode;
  params?: TPayrollImportParams;
}

/** A cell of a row left out, as the file has it; a month is `mm/yyyy`. */
export type TPayrollErrorCell = string | number | boolean | null;

/** A row of "Tải tệp lỗi": the cells of the template, and why the row was left out. */
export interface IPayrollImportErrorRow {
  lineNo: number;
  cells: Record<EPayrollImportColumn, TPayrollErrorCell>;
  reasons: IPayrollImportSkipReason[];
}

/** The answer of `POST /payroll-imports/:id/error-rows`: read again from the file kept. */
export interface IPayrollImportErrorRows {
  /** Of the file the rows are from. */
  fileName: string;
  rows: IPayrollImportErrorRow[];
}
