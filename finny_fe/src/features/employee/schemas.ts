import {
  CITIZEN_ID_PATTERN,
  EApiErrorCode,
  EEmployeePersonalField,
  EEmployeeStatus,
  EMPLOYEE_CODE_PATTERN,
  EMPLOYEE_DATE_MIN_YEAR,
  EPayrollRequestHint,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  EResignationReminder,
  FINNY_ADOPTION_DATE,
  normalizePersonalNumber,
  PERSONAL_TAX_CODE_PATTERN,
  SOCIAL_INSURANCE_NO_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { payrollRequestSummarySchema } from '@/features/payroll-request';
import {
  DATE_INVALID_KEY,
  dayTextSchema,
  getVnTodayIso,
  isUnreadableDay,
  paginatedSchema,
} from '@/lib';
import { readIsoDate } from '@mindra-ui';

import type {
  IEmployeeDetail,
  IEmployeeFormOptions,
  IEmployeeListActions,
  IEmployeeListRow,
  IPayrollApproval,
  IPendingApprovalRow,
  IRehireRecorded,
  IResignationRecorded,
  IResignationReminder,
  IRevealedEmployeeField,
} from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const codedRef = z.object({ id: z.string(), code: z.string(), name: z.string() });
const employeeRef = codedRef;

export const employeeListPageSchema = paginatedSchema(
  z.object({
    id: z.string(),
    code: z.string(),
    fullName: z.string(),
    departmentName: z.string(),
    jobTitle: z.string().nullable(),
    manager: employeeRef.nullable(),
    userEmail: z.string().nullable(),
    resignationDate: z.string().nullable(),
    status: z.enum(EEmployeeStatus),
  }) satisfies z.ZodType<IEmployeeListRow>,
);

export const employeeListActionsSchema = z.object({
  canCreate: z.boolean(),
}) satisfies z.ZodType<IEmployeeListActions>;

export const employeeDetailSchema = z.object({
  id: z.string(),
  companyId: z.string(),
  companyName: z.string(),
  code: z.string(),
  fullName: z.string(),
  user: z
    .object({
      id: z.string(),
      email: z.string(),
      // The backend release before this one does not send it.
      phone: z.string().nullable().default(null),
      isLocked: z.boolean().default(false),
    })
    .nullable(),
  department: codedRef,
  jobTitle: z.string().nullable(),
  manager: employeeRef.nullable(),
  citizenId: z.string().nullable(),
  personalTaxCode: z.string().nullable(),
  socialInsuranceNo: z.string().nullable(),
  payrollAccount: z
    .object({ bank: codedRef, accountNo: z.string(), holder: z.string() })
    .nullable(),
  payrollAccountChangedAt: z.string().nullable(),
  hireDate: z.string().nullable(),
  resignationDate: z.string().nullable(),
  rehireDate: z.string().nullable(),
  status: z.enum(EEmployeeStatus),
  isErased: z.boolean(),
  pendingRequest: payrollRequestSummarySchema.nullable(),
  payrollRequestHint: z.enum(EPayrollRequestHint).nullable(),
  updatedAt: z.string(),
  actions: z.object({
    canEdit: z.boolean(),
    canDelete: z.boolean(),
    canRecordResignation: z.boolean(),
    canChangeResignation: z.boolean(),
    canRehire: z.boolean(),
    canChangeRehire: z.boolean(),
    canReveal: z.boolean(),
    canOpenDocuments: z.boolean(),
  }),
}) satisfies z.ZodType<IEmployeeDetail>;

export const rehireRecordedSchema = employeeDetailSchema.extend({
  // The backend release before this one sends no such notice.
  isAdministratorTold: z.boolean().default(false),
}) satisfies z.ZodType<IRehireRecorded>;

export const resignationRecordedSchema = z.object({
  employee: employeeDetailSchema,
  headOf: z.array(z.string()),
}) satisfies z.ZodType<IResignationRecorded>;

/** One of the `details` of `RESIGNATION_REMINDERS`. */
export const resignationReminderSchema = z.object({
  code: z.enum(EResignationReminder),
  mentions: z.array(z.string()),
}) satisfies z.ZodType<IResignationReminder>;

export const revealedFieldSchema = z.object({
  field: z.enum(EEmployeePersonalField),
  value: z.string(),
}) satisfies z.ZodType<IRevealedEmployeeField>;

export const employeeFormOptionsSchema = z.object({
  departments: z.array(codedRef),
  managers: z.array(employeeRef),
  users: z.array(z.object({ id: z.string(), name: z.string(), email: z.string() })),
  banks: z.array(codedRef),
}) satisfies z.ZodType<IEmployeeFormOptions>;

export const pendingApprovalsSchema = z.array(
  z.object({
    id: z.string(),
    kind: z.enum(EPayrollRequestKind),
    company: codedRef.extend({ isActive: z.boolean() }),
    employee: employeeRef,
    submittedBy: z.string(),
    submittedAt: z.string(),
    daysWaiting: z.number(),
    // A backend from before the field takes no request without its document: none is marked.
    isMissingFile: z.boolean().default(false),
  }) satisfies z.ZodType<IPendingApprovalRow>,
);

const accountView = z.object({ bank: codedRef, accountNo: z.string(), holder: z.string() });

export const payrollApprovalSchema = z.object({
  id: z.string(),
  kind: z.enum(EPayrollRequestKind),
  status: z.enum(EPayrollRequestStatus),
  company: codedRef,
  employee: employeeRef,
  current: accountView.nullable(),
  proposed: accountView.nullable(),
  reason: z.string().nullable(),
  submittedBy: z.string(),
  submittedAt: z.string(),
  documentName: z.string(),
  // Likewise: see `pendingApprovalsSchema`.
  isMissingFile: z.boolean().default(false),
  inUseBy: z.object({ code: z.string(), companyName: z.string() }).nullable(),
  // A backend from before these two fields says nothing of the link nor the email: no note.
  linkChangedAt: z.string().nullable().default(null),
  senderEmailChangedAt: z.string().nullable().default(null),
  isOwnerLocked: z.boolean(),
}) satisfies z.ZodType<IPayrollApproval>;

/** A select or a date has no `null`: nothing chosen is `''`. */
const optionalText = z.string().transform((value) => value.trim() || null);

const REQUIRED_KEY = `error.${EApiErrorCode.FieldRequired}`;

/** 5g: the format of each personal number, as the backend checks it. */
const NUMBER_FORMATS = {
  citizenId: { pattern: CITIZEN_ID_PATTERN, key: `error.${EApiErrorCode.CitizenIdInvalid}` },
  personalTaxCode: {
    pattern: PERSONAL_TAX_CODE_PATTERN,
    key: `error.${EApiErrorCode.PersonalTaxCodeInvalid}`,
  },
  socialInsuranceNo: {
    pattern: SOCIAL_INSURANCE_NO_PATTERN,
    key: `error.${EApiErrorCode.SocialInsuranceNoInvalid}`,
  },
} as const;

type TNumberField = keyof typeof NUMBER_FORMATS;

/** What is wrong with a personal number, as a key of the `employee` namespace; `null` if nothing. */
const findNumberProblem = (
  field: TNumberField,
  value: string | null,
  isRequired: boolean,
): string | null => {
  const { pattern, key } = NUMBER_FORMATS[field];
  const digits = normalizePersonalNumber(value ?? '');
  if (digits === '') return isRequired ? REQUIRED_KEY : null;
  return pattern.test(digits) ? null : key;
};

/**
 * The forms send what was typed; the backend answers every rule at once (5a to 5k, N1a, L1a) and
 * the dialog shows each sentence under its field. Only a date box that holds no real day stops the
 * form here (MSG-CHUNG-16): the backend could not tell which box it is. What the form can see
 * wrong in the other boxes is then told with it, so that one "Lưu" names every wrong box.
 */
export const resignationFormSchema = z.object({ date: dayTextSchema });

export type TResignationFormValues = z.input<typeof resignationFormSchema>;

/** `isErased`: the citizen id is asked for again (QT-21b f). */
export const composeRehireFormSchema = (isErased: boolean) =>
  z
    .object({
      date: z.string(),
      isResignationMistaken: z.boolean(),
      citizenId: optionalText,
    })
    .superRefine(({ date, isResignationMistaken, citizenId }, context) => {
      // A mistaken resignation has no return date: its box is not shown.
      if (isResignationMistaken || !isUnreadableDay(date)) return;
      context.addIssue({ code: 'custom', path: ['date'], message: DATE_INVALID_KEY });
      const problem = isErased ? findNumberProblem('citizenId', citizenId, true) : null;
      if (problem) context.addIssue({ code: 'custom', path: ['citizenId'], message: problem });
    })
    .transform(({ date, ...input }) => ({ ...input, date: readIsoDate(date) }));

export type TRehireFormValues = z.input<ReturnType<typeof composeRehireFormSchema>>;
export type TRehireFormInput = z.output<ReturnType<typeof composeRehireFormSchema>>;

/** The confirmation dialog: the reason of a rejection (D3a); confirming asks for the password apart. */
export const approvalFormSchema = z.object({ reason: z.string() });

export type TApprovalFormValues = z.input<typeof approvalFormSchema>;

/**
 * FIN-01 Bảng 4.8, shared by "add" and "edit". `isPriorLeaver` and `resignationDate` are of the add
 * form only (QT-43.8).
 */
const employeeFields = z.object({
  isPriorLeaver: z.boolean(),
  code: z.string().trim(),
  fullName: z.string().trim(),
  userId: optionalText,
  departmentId: z.string(),
  jobTitle: optionalText,
  managerId: optionalText,
  citizenId: optionalText,
  personalTaxCode: optionalText,
  socialInsuranceNo: optionalText,
  hireDate: optionalText,
  resignationDate: optionalText,
});

export type TEmployeeFormValues = z.input<typeof employeeFields>;
export type TEmployeeFormInput = z.output<typeof employeeFields>;
export type TEmployeeForm = UseFormReturn<TEmployeeFormValues, unknown, TEmployeeFormInput>;

/**
 * The boxes left empty that a save needs (5a), of a new record or of `employee` edited. A linked
 * account gives the name. An edit keeps a personal number left empty, so the citizen id is asked
 * for only on a record that has none (QT-21 d); a resigned one may be a prior leaver, who goes
 * without it (QT-43.8 d), which only the backend knows.
 */
const findMissingBoxes = (
  input: TEmployeeFormInput,
  employee: IEmployeeDetail | undefined,
): (keyof TEmployeeFormInput)[] => {
  const isLinked = input.userId !== null || Boolean(employee?.user);
  const needsCitizenId = employee
    ? employee.citizenId === null && employee.status !== EEmployeeStatus.Resigned
    : !input.isPriorLeaver;
  const needed = [
    'code',
    ...(isLinked ? [] : (['fullName'] as const)),
    'departmentId',
    ...(input.isPriorLeaver ? (['resignationDate'] as const) : []),
    ...(needsCitizenId ? (['citizenId'] as const) : []),
  ] as const;
  return needed.filter((field) => !input[field]);
};

/**
 * 5i (QT-43.7): why the account of the working record `employee` may not be linked, changed or
 * removed, as far as the record says so; in the order of the backend, which knows the other reasons.
 */
const findLinkProblem = (userId: string | null, employee: IEmployeeDetail): string | null => {
  const isUnchanged = userId === (employee.user?.id ?? null);
  if (isUnchanged || employee.status !== EEmployeeStatus.Active) return null;
  if (employee.resignationDate !== null) return `error.${EApiErrorCode.EmployeeLinkHasResignation}`;
  return employee.user && employee.pendingRequest
    ? `error.${EApiErrorCode.EmployeeLinkHasPendingRequest}`
    : null;
};

/** 5k: a year from 2000 to the one after this one. */
const isYearInRange = (day: string): boolean => {
  const year = Number(day.slice(0, 4));
  return year >= EMPLOYEE_DATE_MIN_YEAR && year <= Number(getVnTodayIso().slice(0, 4)) + 1;
};

/** What is wrong with a date box that is not empty, as a key; `null` if nothing (5k, 5l). */
const findDateProblem = (
  field: 'hireDate' | 'resignationDate',
  value: string | null,
): string | null => {
  if (isUnreadableDay(value)) return DATE_INVALID_KEY;
  const day = readIsoDate(value);
  if (day === null) return null;
  // From the day the group started to use Finny on, always 5l, however far the year is.
  if (field === 'resignationDate' && day >= FINNY_ADOPTION_DATE)
    return `error.${EApiErrorCode.PriorLeaverDateTooLate}`;
  return isYearInRange(day) ? null : `error.${EApiErrorCode.EmployeeDateYearInvalid}`;
};

/** Of a new record, or of `employee` edited. */
export const composeEmployeeFormSchema = (employee?: IEmployeeDetail) =>
  employeeFields.superRefine((input, context) => {
    const report = (field: keyof TEmployeeFormInput, message: string): void => {
      context.addIssue({ code: 'custom', path: [field], message });
    };
    // The last working day is a box of a prior leaver only.
    const dateBoxes = input.isPriorLeaver
      ? (['hireDate', 'resignationDate'] as const)
      : (['hireDate'] as const);
    if (!dateBoxes.some((field) => isUnreadableDay(input[field]))) return;
    dateBoxes.forEach((field) => {
      const problem = findDateProblem(field, input[field]);
      if (problem) report(field, problem);
    });
    findMissingBoxes(input, employee).forEach((field) => report(field, REQUIRED_KEY));
    if (employee) {
      const linkProblem = findLinkProblem(input.userId, employee);
      if (linkProblem) report('userId', linkProblem);
    }
    // 5b: a rule of prior leavers, and of a code changed.
    const isCodeChecked = employee ? input.code !== employee.code : input.isPriorLeaver;
    if (isCodeChecked && input.code && !EMPLOYEE_CODE_PATTERN.test(input.code))
      report('code', `error.${EApiErrorCode.EmployeeCodeInvalid}`);
    (Object.keys(NUMBER_FORMATS) as TNumberField[]).forEach((field) => {
      const problem = findNumberProblem(field, input[field], false);
      if (problem) report(field, problem);
    });
  });

/** A sentence of Bảng 3.6 one page hands to the next (the record added, the record deleted). */
export const employeeNoticeStateSchema = z.object({ notice: z.string() });
