/**
 * FIN-01 UC 4.8: employee records of the working company. Writes need the HR role at the company
 * of the record and its cell of the FIN-01-HR row (QT-23.1), and are refused to anyone holding the
 * administrator role anywhere (QT-31.6).
 */
import { EApiErrorCode } from './api-error';
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';
import type { ICodedRef } from './partner';
import type { IPayrollRequestSummary } from './payroll-account-request';

export const EEmployeeStatus = {
  Active: 'ACTIVE',
  /** The day after the last working day, at 00:00 (QT-43). */
  Resigned: 'RESIGNED',
} as const;

export type EEmployeeStatus = (typeof EEmployeeStatus)[keyof typeof EEmployeeStatus];

/** The four numbers that are personal data, shown by their last four digits (QT-21a). */
export const EEmployeePersonalField = {
  CitizenId: 'citizenId',
  PersonalTaxCode: 'personalTaxCode',
  SocialInsuranceNo: 'socialInsuranceNo',
  BankAccountNo: 'bankAccountNo',
} as const;

export type EEmployeePersonalField =
  (typeof EEmployeePersonalField)[keyof typeof EEmployeePersonalField];

// FIN-01 Bảng 4.8.
export const EMPLOYEE_CODE_MAX_LENGTH = 30;
/** The rule of every code box (FIN-01 mục 6 dòng 22 c): the record of a prior leaver keeps to it. */
export const EMPLOYEE_CODE_PATTERN = CASH_SOURCE_CODE_PATTERN;
export const EMPLOYEE_NAME_MAX_LENGTH = 200;
export const EMPLOYEE_JOB_TITLE_MAX_LENGTH = 100;
export const CITIZEN_ID_PATTERN = /^\d{12}$/;
export const SOCIAL_INSURANCE_NO_PATTERN = /^\d{10}$/;
export const PERSONAL_TAX_CODE_PATTERN = /^(\d{10}|\d{12})$/;
/** 5k: a date of a record lies between 2000 and the year after this one. */
export const EMPLOYEE_DATE_MIN_YEAR = 2000;
/**
 * The day the group starts to use Finny (FIN-01 QT-43.8, `YYYY-MM-DD`): who left before it may get a
 * record that is resigned from the start.
 */
export const FINNY_ADOPTION_DATE = '2027-01-01';
/** N1c: a resignation date further than this from today asks to be confirmed. */
export const RESIGNATION_WARNING_DAYS = 90;

/**
 * A personal number as stored and compared: without the spaces and dashes a copy from a banking
 * app or an ID card adds (QT-44.1 d). `0011-0098-76543` is `0011009876543`.
 */
export const normalizePersonalNumber = (value: string): string => value.replace(/[\s-]/g, '');

/** How many digits a masked number keeps (QT-21a). */
export const MASKED_VISIBLE_DIGITS = 4;

/** `0011009876543` reads `*********6543`; a value of four digits or fewer stays as it is. */
export const maskPersonalNumber = (value: string): string =>
  value.length <= MASKED_VISIBLE_DIGITS
    ? value
    : `${'*'.repeat(value.length - MASKED_VISIBLE_DIGITS)}${value.slice(-MASKED_VISIBLE_DIGITS)}`;

/** A person in a list: an account or an employee record, with what tells them apart. */
export interface IEmployeeRef {
  id: string;
  code: string;
  name: string;
}

/** One row of `GET /employees` (Bảng 3.8). */
export interface IEmployeeListRow {
  id: string;
  code: string;
  fullName: string;
  departmentName: string;
  jobTitle: string | null;
  manager: IEmployeeRef | null;
  userEmail: string | null;
  /** `YYYY-MM-DD`. */
  resignationDate: string | null;
  status: EEmployeeStatus;
}

/**
 * `GET /employees` (Bảng 3.8): paged by `ADMIN_LIST_PAGE_SIZE`, in the order of the codes. A filter
 * left out, or a flag sent as `false`, keeps every record.
 */
export interface IEmployeeListQuery {
  page?: number;
  limit?: number;
  /** Part of a code or a name, accents and case ignored. */
  q?: string;
  status?: EEmployeeStatus;
  departmentId?: string;
  /** "Có ngày nghỉ việc". */
  hasResignationDate?: boolean;
  /** "Chưa nối tài khoản". */
  isUnlinked?: boolean;
  /** "Thiếu số CCCD". */
  isMissingCitizenId?: boolean;
}

/** `GET /employees/actions`. */
export interface IEmployeeListActions {
  /** The caller may add a record here (2a). */
  canCreate: boolean;
}

/**
 * What the caller may do on a record now, by its state (N1b, N4a, L1b, L3a, Đ1a) and by the
 * caller (2a, 2b, QT-21a d). Computed by the backend; every route checks again.
 */
export interface IEmployeeActions {
  canEdit: boolean;
  canDelete: boolean;
  canRecordResignation: boolean;
  canChangeResignation: boolean;
  canRehire: boolean;
  canChangeRehire: boolean;
  /** Show the full numbers with "Hiện": HR or the chief accountant at the record's company. */
  canReveal: boolean;
  /** "Đề nghị nhập" (no account yet) or "Đề nghị đổi" and "Đề nghị bỏ". */
  canRequestPayrollChange: boolean;
  /** The caller sent the pending request and may still withdraw it. */
  canWithdrawPayrollRequest: boolean;
  /** Open the bank documents of the requests (QT-44.2 g). */
  canOpenDocuments: boolean;
}

/** The payroll account in use, masked. */
export interface IPayrollAccount {
  bank: ICodedRef;
  /** Masked (QT-21a). */
  accountNo: string;
  holder: string;
}

/** `GET /employees/:id`. Personal numbers are masked. */
export interface IEmployeeDetail {
  id: string;
  companyId: string;
  companyName: string;
  code: string;
  fullName: string;
  user: { id: string; email: string } | null;
  department: ICodedRef;
  jobTitle: string | null;
  manager: IEmployeeRef | null;
  citizenId: string | null;
  personalTaxCode: string | null;
  socialInsuranceNo: string | null;
  payrollAccount: IPayrollAccount | null;
  /** When an approved request last changed the payroll account. */
  payrollAccountChangedAt: string | null;
  /** `YYYY-MM-DD` for the three dates. */
  hireDate: string | null;
  resignationDate: string | null;
  rehireDate: string | null;
  status: EEmployeeStatus;
  /** The personal numbers were erased at the end of their retention (QT-21b). */
  isErased: boolean;
  pendingRequest: IPayrollRequestSummary | null;
  /** Sent back with an edit: a save is refused when someone else saved in between. */
  updatedAt: string;
  actions: IEmployeeActions;
}

/** `POST /employees/:id/reveal`. */
export interface IRevealEmployeeFieldInput {
  field: EEmployeePersonalField;
}

export interface IRevealedEmployeeField {
  field: EEmployeePersonalField;
  value: string;
}

/** A payroll account typed when a record is added: it becomes a request (QT-44.2 b). */
export interface IInitialPayrollAccountInput {
  bankId: string;
  accountNo: string;
  holder: string;
  /** The id `POST /employee-documents` answered. */
  documentId: string;
}

/**
 * Body of `POST /employees`. The company is always the working company. A personal number left
 * empty is `null`.
 */
export interface ICreateEmployeeInput {
  code: string;
  /** Ignored when `userId` is set: the name comes from the account (QT-21l). */
  fullName: string;
  userId: string | null;
  departmentId: string;
  jobTitle: string | null;
  managerId: string | null;
  citizenId: string | null;
  personalTaxCode: string | null;
  socialInsuranceNo: string | null;
  /** `YYYY-MM-DD`. */
  hireDate: string | null;
  payrollAccount: IInitialPayrollAccountInput | null;
  /** Warnings already shown and accepted ("Vẫn lưu"). */
  acknowledged: EEmployeeWarning[];
}

/**
 * Body of `POST /employees/prior-leavers`: the record of someone who left before
 * `FINNY_ADOPTION_DATE` (QT-43.8). It is saved resigned, without an account or a payroll account,
 * and the citizen id may stay empty.
 */
export interface ICreatePriorLeaverInput extends Omit<
  ICreateEmployeeInput,
  'userId' | 'payrollAccount' | 'acknowledged'
> {
  /** The last working day, `YYYY-MM-DD`; `null` is answered as a missing field. */
  resignationDate: string | null;
}

/**
 * Body of `PATCH /employees/:id`. The code never changes; the payroll account changes only through
 * a request. Only a field whose value changed is checked (QT-22).
 */
export interface IUpdateEmployeeInput {
  fullName: string;
  userId: string | null;
  departmentId: string;
  jobTitle: string | null;
  managerId: string | null;
  /** `undefined` keeps the stored number, `null` clears it. */
  citizenId?: string | null;
  personalTaxCode?: string | null;
  socialInsuranceNo?: string | null;
  hireDate: string | null;
  updatedAt: string;
}

/**
 * The warnings that do not block: the request is sent again with the code in `acknowledged`
 * (5j, Đ2f, Đ2g, N1c, step 3 of the resignation flow, the confirmation of a delete). Each is
 * also the error code the first answer carries.
 */
export const EEmployeeWarning = {
  PayrollAccountInUse: EApiErrorCode.PayrollAccountInUse,
  PayrollAccountPending: EApiErrorCode.PayrollAccountPending,
  ResignationDateFar: EApiErrorCode.ResignationDateFar,
  ResignationTakesEffect: EApiErrorCode.ResignationTakesEffect,
  DeleteIrreversible: EApiErrorCode.EmployeeDeleteIrreversible,
} as const;

export type EEmployeeWarning = (typeof EEmployeeWarning)[keyof typeof EEmployeeWarning];

/** Body of `PUT /employees/:id/resignation`: record or change the last working day. */
export interface IRecordResignationInput {
  /** `YYYY-MM-DD`. */
  date: string;
  acknowledged: EEmployeeWarning[];
}

/**
 * Body of `PUT /employees/:id/rehire`: a return date, or the resignation date marked as a mistake
 * (QT-23.4a). A record whose numbers were erased needs the citizen id again (QT-21b f).
 */
export interface IRehireInput {
  /** `YYYY-MM-DD`; `null` with `isResignationMistaken`. */
  date: string | null;
  isResignationMistaken: boolean;
  citizenId: string | null;
}

/** `GET /employees/form-options`: what the add form chooses from. */
export interface IEmployeeFormOptions {
  /** Active departments of the working company. */
  departments: ICodedRef[];
  /** Working records of the working company. */
  managers: IEmployeeRef[];
  /** Active accounts of the whole group, name and email only (QT-21k). */
  users: { id: string; name: string; email: string }[];
  banks: ICodedRef[];
}

/** `POST /employee-documents`: a bank document waiting to be attached to a request. */
export interface IEmployeeDocument {
  id: string;
  fileName: string;
  sizeBytes: number;
}

/**
 * The answer of `PUT /employees/:id/resignation`. `headOf` lists the departments the person heads:
 * HR is reminded to choose new heads, nothing is blocked (step 2).
 */
export interface IResignationRecorded {
  employee: IEmployeeDetail;
  headOf: string[];
}
