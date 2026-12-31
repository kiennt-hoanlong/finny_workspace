/**
 * FIN-01 UC 4.8: employee records of the working company. Writes need the HR role at the company
 * of the record and its cell of the FIN-01-HR row (QT-23.1), and are refused to anyone holding the
 * administrator role anywhere (QT-31.6).
 */
import { EApiErrorCode } from './api-error';
import type { IApiErrorDetail } from './api-response';
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';
import type { ICodedRef } from './partner';
import type { EPayrollRequestHint, IPayrollRequestSummary } from './payroll-account-request';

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
/** The rule of every code box (FIN-01 mục 6 dòng 22 c): an edit and a prior leaver keep to it. */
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

/** How many characters a masked number keeps (QT-21a). */
export const MASKED_VISIBLE_DIGITS = 4;

/**
 * QT-21a a: `0011009876543` reads `*********6543` and `MINHAN6868` reads `******6868`; nothing of a
 * value of four characters or fewer is left.
 */
export const maskPersonalNumber = (value: string): string =>
  value.length <= MASKED_VISIBLE_DIGITS
    ? '*'.repeat(value.length)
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
 * What the caller may do on a record now, by its state (N1b, N4a, L1b, L3a) and by the caller
 * (2a, QT-21a d). Computed by the backend; every route checks again. Nobody sends or withdraws a
 * payroll account request from "Nhân viên" (2b): the owner does on "Hồ sơ của tôi".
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
  /** The linked account. Its phone number is changed there, never on the record (Bảng 3.0). */
  user: { id: string; email: string; phone: string | null; isLocked: boolean } | null;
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
  /** 2b: why the owner cannot send a payroll account request; `null` when they can. */
  payrollRequestHint: EPayrollRequestHint | null;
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

/**
 * Body of `POST /employees`. The company is always the working company. A personal number left
 * empty is `null`. A new record has no payroll account: its owner asks for one on "Hồ sơ của tôi"
 * (UC 4.8, step 4).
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
 * Body of `PATCH /employees/:id`. The payroll account changes only through a request. Only a field
 * whose value changed is checked (QT-22).
 */
export interface IUpdateEmployeeInput {
  /** Free in the company (QT-21 a); `undefined` keeps it. */
  code?: string;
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
 * (Đ2f, Đ2g, N1c, steps 2 and 3 of the resignation flow, step 2 of the return to work, the
 * confirmation of a delete). Each is also the error code the first answer carries.
 */
export const EEmployeeWarning = {
  PayrollAccountInUse: EApiErrorCode.PayrollAccountInUse,
  PayrollAccountPending: EApiErrorCode.PayrollAccountPending,
  ResignationDateFar: EApiErrorCode.ResignationDateFar,
  ResignationReminders: EApiErrorCode.ResignationReminders,
  ResignationTakesEffect: EApiErrorCode.ResignationTakesEffect,
  RehireTakesEffect: EApiErrorCode.RehireTakesEffect,
  ResignationMistaken: EApiErrorCode.ResignationMistaken,
  DeleteIrreversible: EApiErrorCode.EmployeeDeleteIrreversible,
} as const;

export type EEmployeeWarning = (typeof EEmployeeWarning)[keyof typeof EEmployeeWarning];

/** What HR is reminded of before a resignation is saved (step 2), in the order shown. */
export const EResignationReminder = {
  /** The person still owes an advance (QT-23.3). The amount is never told. No `mentions`. */
  AdvanceOutstanding: 'ADVANCE_OUTSTANDING',
  /** `mentions`: the names of the departments the person heads. */
  DepartmentHead: 'DEPARTMENT_HEAD',
  /** The person is the last active administrator of the company (QT-43.2c). `mentions`: its name. */
  LastAdministrator: 'LAST_ADMINISTRATOR',
  /** The same for the director. `mentions`: the name of the company. */
  LastCeo: 'LAST_CEO',
} as const;

export type EResignationReminder = (typeof EResignationReminder)[keyof typeof EResignationReminder];

/** One of the `details` of `RESIGNATION_REMINDERS`. None blocks the save. */
export interface IResignationReminder extends IApiErrorDetail {
  code: EResignationReminder;
  mentions: string[];
}

/** Body of `PUT /employees/:id/resignation`: record or change the last working day. */
export interface IRecordResignationInput {
  /** `YYYY-MM-DD`. */
  date: string;
  acknowledged: EEmployeeWarning[];
  /** `updatedAt` of the record as the page read it; a page loaded before this field leaves it out. */
  updatedAt?: string;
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
  /** Left out: nothing accepted yet. */
  acknowledged?: EEmployeeWarning[];
  /** `updatedAt` of the record as the page read it; a page loaded before this field leaves it out. */
  updatedAt?: string;
}

/** The answer of `POST` and `PATCH /employees/:id/rehire`: the record as it is now. */
export interface IRehireRecorded extends IEmployeeDetail {
  /** An administrator of the company was sent the notice of a mistaken date (QT-23.4a d). */
  isAdministratorTold: boolean;
}

/** `GET /employees/form-options`: what the add form chooses from. */
export interface IEmployeeFormOptions {
  /** Active departments of the working company. */
  departments: ICodedRef[];
  /** Working records of the working company. */
  managers: IEmployeeRef[];
  /**
   * Active accounts of the whole group, name and email only (QT-21k), without those linked to a
   * record of the working company (5c).
   */
  users: { id: string; name: string; email: string }[];
  banks: ICodedRef[];
}

/**
 * The answer of `PUT /employees/:id/resignation`. `headOf` lists the departments the person heads.
 * HR is reminded of them before the save (`RESIGNATION_REMINDERS`): only a page loaded from an
 * earlier release still reads them here.
 */
export interface IResignationRecorded {
  employee: IEmployeeDetail;
  headOf: string[];
}
