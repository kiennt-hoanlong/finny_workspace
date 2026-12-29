/**
 * FIN-13 UC 4.16: what the routes of the catch-up payroll imports ("Lương nhập bù") take and
 * answer. Amounts in dong are whole numbers. A month is `YYYY-MM`, a day `YYYY-MM-DD`, an instant
 * an ISO string.
 *
 * QT-59 d: who may not see what each person is paid gets every amount as `null`, and so the
 * employee and the description of an entry, with `payrollMasked: true` on the same record.
 */
import type { IApiErrorDetail } from './api-response';
import type { EJournalEntryStatus, TJournalIssueParam } from './journal-entry';
import type { ICodedRef } from './partner';
import type { EPayrollImportStatus } from './payroll-import';
import type { IUserRef } from './user';

/** QT-82 c: a file of at most 5 MB. The browser checks it before the file is sent, the server after. */
export const PAYROLL_IMPORT_MAX_FILE_BYTES = 5 * 1024 * 1024;

/** The two parts of the multipart body of `POST /payroll-imports`: the file, and its month. */
export const PAYROLL_IMPORT_FILE_FIELD = 'file';
export const PAYROLL_IMPORT_MONTH_FIELD = 'salaryMonth';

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

/**
 * Why an employee of the file was left out while the others were taken in (design 4.16, bước 4).
 * Anything else wrong with a row refuses the whole file (`EPayrollFileIssueCode`).
 */
export const EPayrollImportSkipReason = {
  /** "Mã nhân viên không có trong danh mục nhân viên" of the company. */
  EmployeeNotFound: 'EMPLOYEE_NOT_FOUND',
  /** "Nhân viên đã nghỉ việc trước tháng 09/2026": resigned before the salary month. */
  EmployeeResigned: 'EMPLOYEE_RESIGNED',
} as const;

export type EPayrollImportSkipReason =
  (typeof EPayrollImportSkipReason)[keyof typeof EPayrollImportSkipReason];

/** A row of "Nhân viên bị bỏ qua". */
export interface IPayrollImportSkippedEmployee {
  /** The row of the file, as Excel numbers it: the header is row 1. */
  lineNo: number;
  /** As typed in the file. */
  employeeCode: string;
  /** From the employee record; `null` when the code has none, or the record has no title. */
  jobTitle: string | null;
  reason: EPayrollImportSkipReason;
}

/** One import ("lần nhập"), as the list and every command answer it. */
export interface IPayrollImport {
  id: string;
  /** `YYYY-MM`. A month has one import in force at most, draft or posted (QT-82 d). */
  salaryMonth: string;
  /** The file as uploaded, kept with the import (QT-82 i). */
  fileName: string;
  /** "Người nhập". */
  createdBy: IUserRef;
  /** "Thời điểm nhập". */
  createdAt: string;
  /** "Số nhân viên": the employees taken in, one entry each. */
  employeeCount: number;
  /** The employees of the file left out; no entry was made for them. */
  skippedCount: number;
  status: EPayrollImportStatus;
  /** The debit total of its entries as they are now: a draft can still be edited. */
  totalAmount: number | null;
  payrollMasked: boolean;
  version: number;
}

/** `GET /payroll-imports/:id`. Its entries are a list of their own, by page. */
export interface IPayrollImportDetail extends IPayrollImport {
  /** `null` when `payrollMasked`. */
  columnTotals: TPayrollColumnTotals | null;
  /** By row of the file; `skippedCount` of them. */
  skipped: IPayrollImportSkippedEmployee[];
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

/** An entry of an import: one employee's pay of the month (QT-82 e). */
export interface IPayrollImportEntry {
  id: string;
  /** Given when the import is posted. */
  entryNumber: string | null;
  /** The last day of the salary month. */
  postingDate: string;
  /** An entry of a posted import is amended, cancelled and reversed on its own (QT-82 g). */
  status: EJournalEntryStatus;
  employee: ICodedRef | null;
  /** "Lương tháng 07/2025 NV012". */
  description: string | null;
  /** The debit total. */
  totalAmount: number | null;
  payrollMasked: boolean;
}

/** The body of the routes that act on an import as it was read: post, delete. */
export interface IPayrollImportVersionInput {
  version: number;
}

/** The body of `POST /payroll-imports/:id/cancel`. */
export interface ICancelPayrollImportInput extends IPayrollImportVersionInput {
  /** Required (QT-82 g), at most `PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH`. */
  reason: string;
}

/** The answer of `POST /payroll-imports/:id/post`: all of its entries are posted, or none. */
export interface IPostedPayrollImport {
  payrollImport: IPayrollImport;
  /** The numbers given, one after the other in the order of the employee codes (QT-82 f). */
  entryNumbers: { first: string; last: string };
}

/**
 * What can be wrong with a payroll file (UC 4.16, 2a to 2k). The check goes through the whole file
 * and answers the list at once, in `details` of `PAYROLL_IMPORT_FILE_INVALID`; nothing is saved.
 */
export const EPayrollFileIssueCode = {
  /** 2a: not an Excel file of one sheet, too large, or without a column of the template. */
  TemplateMismatch: 'TEMPLATE_MISMATCH',
  /** No row is left to take in: the file has none, or every employee of it is skipped. */
  NothingToImport: 'NOTHING_TO_IMPORT',
  /** 2c. `params.employeeCode`, `params.firstLineNo`: the row that has the code first. */
  EmployeeDuplicate: 'EMPLOYEE_DUPLICATE',
  /** 2d. `params.salaryMonth`: the cell as typed. `params.selectedMonth`: `YYYY-MM`. */
  MonthMismatch: 'MONTH_MISMATCH',
  /** 2e. `params.netPay`: the cell. `params.expected`: what the other cells of the row come to. */
  NetPayMismatch: 'NET_PAY_MISMATCH',
  /** 2f: not a leaf account in use under 154, 622, 641, 642. `params.accountCode`. */
  ExpenseAccountInvalid: 'EXPENSE_ACCOUNT_INVALID',
  /**
   * 2g: a salary that is not above 0, or an amount that is negative or not whole dong. One entry a
   * row: `field` is the first column at fault, `params.columns` every one of them.
   */
  AmountInvalid: 'AMOUNT_INVALID',
  /** 2j: the expense account asks for a department and the cell is empty. `params.accountCode`. */
  DepartmentRequired: 'DEPARTMENT_REQUIRED',
  /** 2k: no department in use has the code. `params.departmentCode`. */
  DepartmentInvalid: 'DEPARTMENT_INVALID',
} as const;

export type EPayrollFileIssueCode =
  (typeof EPayrollFileIssueCode)[keyof typeof EPayrollFileIssueCode];

/** One thing wrong with a payroll file, placed where the user finds it in Excel. */
export interface IPayrollFileIssue extends IApiErrorDetail {
  code: EPayrollFileIssueCode;
  /** The row of the file, as Excel numbers it. Left out when the issue is of the whole file. */
  lineNo?: number;
  /** The column to correct. */
  field?: EPayrollImportColumn;
  /** What the sentence quotes. The comment of each code names them. */
  params?: Record<string, TJournalIssueParam>;
}
