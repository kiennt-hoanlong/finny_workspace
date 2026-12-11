import {
  ECompanyRole,
  EEmployeePersonalField,
  EEmployeeStatus,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  IEmployeeDetail,
  IEmployeeFormOptions,
  IEmployeeListActions,
  IEmployeeListRow,
  IPayrollApproval,
  IPayrollRequestRow,
  IPendingApprovalRow,
  IRecordHistoryEntry,
  IResignationRecorded,
  IRevealedEmployeeField,
  ISubmittedPayrollRequest,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const codedRef = z.object({ id: z.string(), code: z.string(), name: z.string() });
const employeeRef = codedRef;
const approverRole = z.enum([ECompanyRole.ChiefAccountant, ECompanyRole.Ceo]);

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

const payrollRequestSummary = z.object({
  id: z.string(),
  kind: z.enum(EPayrollRequestKind),
  submittedAt: z.string(),
  submittedBy: z.string(),
  approverRole,
});

export const employeeDetailSchema = z.object({
  id: z.string(),
  companyId: z.string(),
  companyName: z.string(),
  code: z.string(),
  fullName: z.string(),
  user: z.object({ id: z.string(), email: z.string() }).nullable(),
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
  pendingRequest: payrollRequestSummary.nullable(),
  updatedAt: z.string(),
  actions: z.object({
    canEdit: z.boolean(),
    canDelete: z.boolean(),
    canRecordResignation: z.boolean(),
    canChangeResignation: z.boolean(),
    canRehire: z.boolean(),
    canChangeRehire: z.boolean(),
    canReveal: z.boolean(),
    canRequestPayrollChange: z.boolean(),
    canWithdrawPayrollRequest: z.boolean(),
    canOpenDocuments: z.boolean(),
  }),
}) satisfies z.ZodType<IEmployeeDetail>;

export const resignationRecordedSchema = z.object({
  employee: employeeDetailSchema,
  headOf: z.array(z.string()),
}) satisfies z.ZodType<IResignationRecorded>;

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

export const employeeHistoryPageSchema = paginatedSchema(
  z.object({
    id: z.string(),
    occurredAt: z.string(),
    actorName: z.string().nullable(),
    change: z.enum(ERecordHistoryChange),
    field: z.enum(ERecordHistoryField).nullable(),
    before: z.union([z.string(), z.boolean()]).nullable(),
    after: z.union([z.string(), z.boolean()]).nullable(),
    parentName: z.string().nullable(),
  }) satisfies z.ZodType<IRecordHistoryEntry>,
);

export const payrollRequestRowsSchema = z.array(
  z.object({
    id: z.string(),
    kind: z.enum(EPayrollRequestKind),
    submittedAt: z.string(),
    submittedBy: z.string(),
    newBank: codedRef.nullable(),
    newAccountNo: z.string().nullable(),
    status: z.enum(EPayrollRequestStatus),
    decidedBy: z.string().nullable(),
    decidedAt: z.string().nullable(),
    rejectReason: z.string().nullable(),
    documentName: z.string().nullable(),
  }) satisfies z.ZodType<IPayrollRequestRow>,
);

export const submittedPayrollRequestSchema = z.object({
  request: payrollRequestSummary,
  isApproverFallback: z.boolean(),
}) satisfies z.ZodType<ISubmittedPayrollRequest>;

export const pendingApprovalsSchema = z.array(
  z.object({
    id: z.string(),
    kind: z.enum(EPayrollRequestKind),
    company: codedRef,
    employee: employeeRef,
    submittedBy: z.string(),
    submittedAt: z.string(),
    daysWaiting: z.number(),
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
  inUseBy: z.string().nullable(),
}) satisfies z.ZodType<IPayrollApproval>;

/** A select or a date has no `null`: nothing chosen is `''`. */
const optionalText = z.string().transform((value) => value.trim() || null);

/**
 * The forms send what was typed; the backend answers every rule at once (5a to 5k, N1a, L1a) and
 * the dialog shows each sentence under its field.
 */
export const resignationFormSchema = z.object({ date: z.string() });

export type TResignationFormValues = z.input<typeof resignationFormSchema>;

export const rehireFormSchema = z.object({
  date: optionalText,
  isResignationMistaken: z.boolean(),
  citizenId: optionalText,
});

export type TRehireFormValues = z.input<typeof rehireFormSchema>;
export type TRehireFormInput = z.output<typeof rehireFormSchema>;

/** The approval dialog: a reason to reject (D3a), the password to approve (QT-03b). */
export const approvalFormSchema = z.object({ reason: z.string(), password: z.string() });

export type TApprovalFormValues = z.input<typeof approvalFormSchema>;

/** FIN-01 Bảng 4.8, shared by "add" and "edit" (the code is read-only on an edit). */
export const employeeFormSchema = z.object({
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
});

export type TEmployeeFormValues = z.input<typeof employeeFormSchema>;
export type TEmployeeFormInput = z.output<typeof employeeFormSchema>;

/** A sentence of Bảng 3.6 one page hands to the next (the record added, the record deleted). */
export const employeeNoticeStateSchema = z.object({ notice: z.string() });
