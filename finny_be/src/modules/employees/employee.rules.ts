import {
  CITIZEN_ID_PATTERN,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EEmployeeStatus,
  EEmployeeWarning,
  EResignationReminder,
  EMPLOYEE_CODE_PATTERN,
  EMPLOYEE_DATE_MIN_YEAR,
  EPayrollRequestHint,
  EPermissionAction,
  hasPermission,
  IApiFieldError,
  IEmployeeActions,
  IResignationReminder,
  PERSONAL_TAX_CODE_PATTERN,
  RESIGNATION_WARNING_DAYS,
  SOCIAL_INSURANCE_NO_PATTERN,
} from '@finny/shared';
import { fieldError } from '../../common/exceptions/fields-rejected';
import { addDays, daysBetween } from '../../common/rules/calendar';

const isBlank = (value: string | null | undefined): boolean => !value?.trim();

/** A field of the record form, as `checkEmployeeFields` names it. */
export type TEmployeeField =
  | 'code'
  | 'fullName'
  | 'departmentId'
  | 'citizenId'
  | 'personalTaxCode'
  | 'socialInsuranceNo'
  | 'hireDate';

export interface IEmployeeFieldsInput {
  code: string;
  fullName: string;
  userId: string | null;
  departmentId: string;
  citizenId: string | null;
  personalTaxCode: string | null;
  socialInsuranceNo: string | null;
  hireDate: string | null;
}

/** 5k: a year from 2000 to the one after this one. */
const isYearInRange = (date: string, today: string): boolean => {
  const year = Number(date.slice(0, 4));
  return year >= EMPLOYEE_DATE_MIN_YEAR && year <= Number(today.slice(0, 4)) + 1;
};

const NUMBER_FORMATS: readonly [TEmployeeField, RegExp, EApiErrorCode][] = [
  ['citizenId', CITIZEN_ID_PATTERN, EApiErrorCode.CitizenIdInvalid],
  ['personalTaxCode', PERSONAL_TAX_CODE_PATTERN, EApiErrorCode.PersonalTaxCodeInvalid],
  ['socialInsuranceNo', SOCIAL_INSURANCE_NO_PATTERN, EApiErrorCode.SocialInsuranceNoInvalid],
];

/**
 * UC 4.8, 5a, 5e, 5g, 5k: every broken field of the record form at once. `isChecked` tells which
 * fields to look at: all of them for a new record, those whose value changed for an edit (QT-22).
 * The name is not asked for when an account is linked: it comes from the account (QT-21l), nor the
 * citizen id of a prior leaver still resigned (QT-43.8 d).
 */
export const checkEmployeeFields = (
  input: IEmployeeFieldsInput,
  isChecked: (field: TEmployeeField) => boolean,
  today: string,
  { isCitizenIdRequired = true }: { isCitizenIdRequired?: boolean } = {},
): IApiFieldError[] => {
  const errors: IApiFieldError[] = [];
  const required: [TEmployeeField, string | null][] = [
    ['code', input.code],
    ['fullName', input.userId === null ? input.fullName : 'linked'],
    ['departmentId', input.departmentId],
    ...(isCitizenIdRequired
      ? [['citizenId', input.citizenId] satisfies [TEmployeeField, string | null]]
      : []),
  ];
  for (const [field, value] of required) {
    if (isChecked(field) && isBlank(value)) {
      errors.push(fieldError(field, EApiErrorCode.FieldRequired));
    }
  }
  for (const [field, pattern, code] of NUMBER_FORMATS) {
    const value = input[field as 'citizenId' | 'personalTaxCode' | 'socialInsuranceNo'];
    if (isChecked(field) && !isBlank(value) && !pattern.test(value ?? '')) {
      errors.push(fieldError(field, code));
    }
  }
  if (isChecked('hireDate') && input.hireDate !== null && !isYearInRange(input.hireDate, today)) {
    errors.push(fieldError('hireDate', EApiErrorCode.EmployeeDateYearInvalid));
  }
  return errors;
};

/** 5b: the characters a code box takes; a blank code is a missing field (5a). */
export const checkCodeCharacters = (code: string): IApiFieldError[] =>
  !code || EMPLOYEE_CODE_PATTERN.test(code)
    ? []
    : [fieldError('code', EApiErrorCode.EmployeeCodeInvalid)];

/**
 * 5m: the hire date of a record is not after its last working day. A year already refused (5k) is
 * not compared: one box, one sentence.
 */
export const checkHireDate = (
  hireDate: string | null,
  resignationDate: string | null,
  today: string,
): IApiFieldError[] =>
  hireDate && resignationDate && hireDate > resignationDate && isYearInRange(hireDate, today)
    ? [fieldError('hireDate', EApiErrorCode.HireAfterResignation, [resignationDate])]
    : [];

/**
 * The roles that need a working record (QT-45.1 e): the last one of their holder keeps its account
 * (QT-43.7 h). In the order a sentence lists them.
 */
export const WORKING_RECORD_ROLES = [
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
  ECompanyRole.Cashier,
  ECompanyRole.Hr,
] as const satisfies readonly ECompanyRole[];

/** What decides whether the account of a record may be linked, changed or removed (QT-43.7). */
export interface ILinkState {
  status: EEmployeeStatus;
  resignationDate: string | null;
  /** The record has an account now. */
  isLinked: boolean;
  /** The linked account is not locked. */
  isAccountOpen: boolean;
  hasPayrollAccount: boolean;
  /** A payroll account request in any state, withdrawn and rejected ones included. */
  hasPayrollRequest: boolean;
  hasPendingRequest: boolean;
  /**
   * The names of the `WORKING_RECORD_ROLES` the linked account holds, at any company, when this is
   * its last working record; empty otherwise.
   */
  rolesOnLastRecord: string[];
  /**
   * The linked account heads a department marked "Là Bộ phận Nhân sự", at any company (QT-43.7 c):
   * with another account linked, that person could confirm their own record (QT-44.5 b).
   */
  isHrHead: boolean;
}

/**
 * 5i: why the account may not be linked, changed or removed now; `null` when it may. Only the first
 * reason is given, in the order (1) to (8) of 5i.
 */
export const checkLinkChange = (state: ILinkState): IApiFieldError | null => {
  const isResigned = state.status === EEmployeeStatus.Resigned;
  const reasons: [boolean, EApiErrorCode, string[]?][] = [
    [
      !isResigned && state.resignationDate !== null,
      EApiErrorCode.EmployeeLinkHasResignation,
      [state.resignationDate ?? ''],
    ],
    [isResigned && !state.isLinked, EApiErrorCode.EmployeeLinkResignedUnlinked],
    [isResigned && state.isAccountOpen, EApiErrorCode.EmployeeLinkAccountOpen],
    [isResigned && state.hasPayrollAccount, EApiErrorCode.EmployeeLinkHasPayroll],
    [isResigned && state.hasPayrollRequest, EApiErrorCode.EmployeeLinkHasPayrollRequest],
    [state.isLinked && state.hasPendingRequest, EApiErrorCode.EmployeeLinkHasPendingRequest],
    [
      state.rolesOnLastRecord.length > 0,
      EApiErrorCode.EmployeeLinkLastWorkingRecord,
      state.rolesOnLastRecord,
    ],
    [state.isHrHead, EApiErrorCode.EmployeeLinkHrHead],
  ];
  const first = reasons.find(([applies]) => applies);
  return first ? fieldError('userId', first[1], first[2] ?? []) : null;
};

export interface IDeletionFacts {
  /** An entry, drafts and cancelled ones included, a payroll import or a balance names it. */
  hasEntries: boolean;
  hasPayrollAccount: boolean;
  hasPayrollRequests: boolean;
  /** Codes of the records it is the manager of. */
  managedCodes: string[];
  /** Names of the departments it heads. */
  headedDepartments: string[];
  /** The record has an account now. */
  isLinked: boolean;
}

/** X1a to X1f (QT-23.2): every reason the record cannot go, in that order. */
export const checkDeletion = (facts: IDeletionFacts): IApiFieldError[] => [
  ...(facts.hasEntries ? [fieldError('employee', EApiErrorCode.EmployeeHasEntries)] : []),
  ...(facts.hasPayrollAccount
    ? [fieldError('employee', EApiErrorCode.EmployeeHasPayrollAccount)]
    : []),
  ...(facts.hasPayrollRequests
    ? [fieldError('employee', EApiErrorCode.EmployeeHasPayrollRequests)]
    : []),
  ...(facts.managedCodes.length > 0
    ? [fieldError('employee', EApiErrorCode.EmployeeIsManager, facts.managedCodes)]
    : []),
  ...(facts.headedDepartments.length > 0
    ? [fieldError('employee', EApiErrorCode.EmployeeIsDepartmentHead, facts.headedDepartments)]
    : []),
  ...(facts.isLinked ? [fieldError('employee', EApiErrorCode.EmployeeIsLinked)] : []),
];

/** A warning the caller has to accept before the save goes through. */
export interface IEmployeeWarningAsked {
  code: EEmployeeWarning;
  mentions: string[];
  /** For `RESIGNATION_REMINDERS`: every reminder, told at once. */
  details?: IResignationReminder[];
}

/** What losing the person means to the company (step 2). */
export interface IResignationImpact {
  companyName: string;
  /** The person still owes an advance there (QT-23.3). */
  hasAdvance: boolean;
  /** Names of the departments they head there. */
  headedDepartments: string[];
  /** They hold the role there and no other active account does (QT-43.2c). */
  isLastAdministrator: boolean;
  isLastCeo: boolean;
}

/** Step 2: every reminder that applies, in the order of the specification. None blocks. */
export const listResignationReminders = ({
  companyName,
  hasAdvance,
  headedDepartments,
  isLastAdministrator,
  isLastCeo,
}: IResignationImpact): IResignationReminder[] => [
  ...(hasAdvance ? [{ code: EResignationReminder.AdvanceOutstanding, mentions: [] }] : []),
  ...(headedDepartments.length > 0
    ? [{ code: EResignationReminder.DepartmentHead, mentions: headedDepartments }]
    : []),
  ...(isLastAdministrator
    ? [{ code: EResignationReminder.LastAdministrator, mentions: [companyName] }]
    : []),
  ...(isLastCeo ? [{ code: EResignationReminder.LastCeo, mentions: [companyName] }] : []),
];

export interface IResignationCheck {
  code: string;
  hireDate: string | null;
  /** The name of the linked account, for the question of step 3. */
  linkedUserName: string | null;
  date: string;
  today: string;
  /** Of step 2, all in one question. */
  reminders: IResignationReminder[];
  acknowledged: readonly string[];
}

/**
 * Recording or changing a last working day: 5k and N1a refuse it; then it asks, one question at a
 * time: the far date (N1c), the reminders of step 2, and last the one about today (step 3).
 */
export const checkResignation = ({
  code,
  hireDate,
  linkedUserName,
  date,
  today,
  reminders,
  acknowledged,
}: IResignationCheck): { errors: IApiFieldError[]; warning: IEmployeeWarningAsked | null } => {
  if (!isYearInRange(date, today)) {
    return { errors: [fieldError('date', EApiErrorCode.EmployeeDateYearInvalid)], warning: null };
  }
  if (hireDate !== null && date < hireDate) {
    return { errors: [fieldError('date', EApiErrorCode.ResignationBeforeHire)], warning: null };
  }
  const isFar = Math.abs(daysBetween(today, date)) > RESIGNATION_WARNING_DAYS;
  if (isFar && !acknowledged.includes(EEmployeeWarning.ResignationDateFar)) {
    return { errors: [], warning: { code: EEmployeeWarning.ResignationDateFar, mentions: [date] } };
  }
  if (reminders.length > 0 && !acknowledged.includes(EEmployeeWarning.ResignationReminders)) {
    return {
      errors: [],
      warning: { code: EEmployeeWarning.ResignationReminders, mentions: [], details: reminders },
    };
  }
  if (date <= today && !acknowledged.includes(EEmployeeWarning.ResignationTakesEffect)) {
    const mentions = [
      code,
      addDays(today, 1),
      ...(linkedUserName === null ? [] : [linkedUserName]),
    ];
    return { errors: [], warning: { code: EEmployeeWarning.ResignationTakesEffect, mentions } };
  }
  return { errors: [], warning: null };
};

export interface IRehireCheck {
  code: string;
  resignationDate: string;
  /** The personal numbers were erased (QT-21b). */
  isErased: boolean;
  date: string | null;
  isResignationMistaken: boolean;
  citizenId: string | null;
  today: string;
  acknowledged: readonly string[];
}

/**
 * "Làm việc lại" and "Sửa ngày làm việc lại": L1a, 5k and QT-21b f. A day that is today or past, or a
 * resignation marked as a mistake, brings the record back at once (QT-23.4 d, QT-23.4a b): it asks first
 * (step 2, QT-23.4a e).
 */
export const checkRehire = ({
  code,
  resignationDate,
  isErased,
  date,
  isResignationMistaken,
  citizenId,
  today,
  acknowledged,
}: IRehireCheck): {
  errors: IApiFieldError[];
  warning: IEmployeeWarningAsked | null;
  isImmediate: boolean;
} => {
  const errors: IApiFieldError[] = [];
  if (!isResignationMistaken) {
    if (date === null) {
      errors.push(fieldError('date', EApiErrorCode.FieldRequired));
    } else if (!isYearInRange(date, today)) {
      errors.push(fieldError('date', EApiErrorCode.EmployeeDateYearInvalid));
    } else if (date <= resignationDate) {
      errors.push(fieldError('date', EApiErrorCode.RehireNotAfterResignation, [resignationDate]));
    }
  }
  if (isErased && isBlank(citizenId)) {
    errors.push(fieldError('citizenId', EApiErrorCode.FieldRequired));
  } else if (isErased && !CITIZEN_ID_PATTERN.test(citizenId ?? '')) {
    errors.push(fieldError('citizenId', EApiErrorCode.CitizenIdInvalid));
  }
  const isImmediate = isResignationMistaken || (date !== null && date <= today);
  const question: IEmployeeWarningAsked = isResignationMistaken
    ? { code: EEmployeeWarning.ResignationMistaken, mentions: [code, resignationDate] }
    : { code: EEmployeeWarning.RehireTakesEffect, mentions: [code] };
  const isAsked = errors.length === 0 && isImmediate && !acknowledged.includes(question.code);
  return { errors, warning: isAsked ? question : null, isImmediate };
};

/** What the caller may do at the record's company. */
export interface IEmployeeCaller {
  /** Add a record: the Create cell, as `canWrite`. */
  canCreate: boolean;
  /** HR role and the cell of the FIN-01-HR row there, no administrator role anywhere (QT-23.1). */
  canWrite: boolean;
  /** Delete a record: the Delete cell, as `canWrite`. */
  canDelete: boolean;
  /** HR or chief accountant there (QT-21a d). */
  canReveal: boolean;
  /** HR there (QT-44.2 g); the sender and the confirmer open it whatever they hold. */
  canOpenDocuments: boolean;
  callerId: string;
}

export interface IEmployeeState {
  status: EEmployeeStatus;
  resignationDate: string | null;
  rehireDate: string | null;
}

/**
 * The buttons of a record by its state (N1b, N4a, L1b) and the caller (2a). None sends or withdraws
 * a payroll account request: only the owner does, on "Hồ sơ của tôi" (2b, QT-44.2 a, QT-44.6 c).
 */
export const computeEmployeeActions = (
  caller: IEmployeeCaller,
  state: IEmployeeState,
): IEmployeeActions => {
  const isWorking = state.status === EEmployeeStatus.Active;
  const write = (when: boolean): boolean => caller.canWrite && when;
  return {
    canEdit: write(true),
    canDelete: caller.canDelete,
    canRecordResignation: write(isWorking && state.resignationDate === null),
    canChangeResignation: write(isWorking && state.resignationDate !== null),
    canRehire: write(!isWorking && state.rehireDate === null),
    canChangeRehire: write(!isWorking && state.rehireDate !== null),
    canReveal: caller.canReveal,
    canOpenDocuments: caller.canOpenDocuments,
  };
};

/**
 * 2b (QT-44.2 i): why nobody can ask for a change of the payroll account of this record. A working
 * record needs a linked account first; a resigned one needs an account that can still sign in.
 */
export const computePayrollRequestHint = ({
  status,
  isLinked,
  canSignIn,
}: {
  status: EEmployeeStatus;
  isLinked: boolean;
  /** The linked account is not locked. */
  canSignIn: boolean;
}): EPayrollRequestHint | null => {
  if (status === EEmployeeStatus.Active) {
    return isLinked ? null : EPayrollRequestHint.NotLinked;
  }
  return isLinked && canSignIn ? null : EPayrollRequestHint.ResignedNoLogin;
};

/** What `composeEmployeeCaller` reads about the caller at the record's company. */
export interface ICallerFacts {
  callerId: string;
  /** The roles held at that company. */
  roles: readonly string[];
  /** The cells held at that company. */
  held: readonly string[];
  /** Holds the administrator role at any company (QT-31.6, QT-21a g). */
  isAdministrator: boolean;
  isCompanyActive: boolean;
}

/**
 * QT-23.1: a write needs the HR role at the company and the cell of the FIN-01-HR row, no
 * administrator role anywhere (QT-31.6) and an active company (QT-16.2). QT-21a d g: HR or the chief
 * accountant there reveal a number, never an administrator. QT-44.2 g: HR there opens a bank
 * document.
 */
export const composeEmployeeCaller = ({
  callerId,
  roles,
  held,
  isAdministrator,
  isCompanyActive,
}: ICallerFacts): IEmployeeCaller => {
  const isHr = roles.includes(ECompanyRole.Hr);
  const isHrOrChiefAccountant = isHr || roles.includes(ECompanyRole.ChiefAccountant);
  const may = (action: EPermissionAction): boolean =>
    isHr &&
    !isAdministrator &&
    isCompanyActive &&
    hasPermission(held, EAuditModule.Fin01Hr, action);
  return {
    callerId,
    canCreate: may(EPermissionAction.Create),
    canWrite: may(EPermissionAction.Update),
    canDelete: may(EPermissionAction.Delete),
    canReveal: isHrOrChiefAccountant && !isAdministrator,
    canOpenDocuments: isHr,
  };
};

/** A step of the life of a record, as its routes name it. */
export type TLifecycleAction =
  'recordResignation' | 'changeResignation' | 'rehire' | 'changeRehire';

const LIFECYCLE_FLAGS: Readonly<Record<TLifecycleAction, keyof IEmployeeActions>> = {
  recordResignation: 'canRecordResignation',
  changeResignation: 'canChangeResignation',
  rehire: 'canRehire',
  changeRehire: 'canChangeRehire',
};

/**
 * N1b, N4a, L1b, L3a: whether the record's state allows the step now, by the same table as its
 * buttons. A cancellation follows its change: "Hủy nghỉ việc" with "Sửa ngày nghỉ việc", "Hủy làm
 * việc lại" with "Sửa ngày làm việc lại"; "Sửa ngày nghỉ ghi nhầm" with "Làm việc lại".
 */
export const isLifecycleActionAllowed = (
  action: TLifecycleAction,
  state: IEmployeeState,
): boolean =>
  computeEmployeeActions(
    {
      callerId: '',
      canCreate: true,
      canWrite: true,
      canDelete: true,
      canReveal: false,
      canOpenDocuments: false,
    },
    state,
  )[LIFECYCLE_FLAGS[action]];
