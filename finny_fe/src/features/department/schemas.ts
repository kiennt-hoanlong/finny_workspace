import { DEPARTMENT_CODE_PATTERN, EDepartmentStaffIssue, EDepartmentStatus } from '@finny/shared';
import { z } from 'zod';

import type {
  ICreateDepartmentInput,
  IDepartment,
  IDepartmentFormOptions,
  IDepartmentSaved,
  IDepartmentTree,
  TDepartmentStaffIssue,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const departmentShape = {
  id: z.string(),
  code: z.string(),
  name: z.string(),
  parentId: z.string().nullable(),
  head: z.object({ employeeId: z.string(), name: z.string() }).nullable(),
  status: z.enum(EDepartmentStatus),
  isHrDepartment: z.boolean(),
  updatedAt: z.string(),
};

export const departmentSchema = z.object(departmentShape) satisfies z.ZodType<IDepartment>;

export const departmentSavedSchema = z.object({
  ...departmentShape,
  isHeadWithoutRoleReported: z.boolean().optional(),
}) satisfies z.ZodType<IDepartmentSaved>;

export const departmentTreeSchema = z.object({
  rows: z.array(
    z.object({
      ...departmentShape,
      depth: z.number(),
      activeEmployeeCount: z.number(),
      actions: z.object({
        canEdit: z.boolean(),
        canDeactivate: z.boolean(),
        canReactivate: z.boolean(),
        canDelete: z.boolean(),
      }),
    }),
  ),
  canCreate: z.boolean(),
}) satisfies z.ZodType<IDepartmentTree>;

export const departmentFormOptionsSchema = z.object({
  parents: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() })),
  heads: z.array(
    z.object({
      employeeId: z.string(),
      employeeCode: z.string(),
      name: z.string(),
      isManager: z.boolean(),
    }),
  ),
}) satisfies z.ZodType<IDepartmentFormOptions>;

/** One of the `details` of `DEPARTMENT_HAS_STAFF` (UC 4.7, 5c). */
export const departmentStaffIssueSchema = z.discriminatedUnion('code', [
  z.object({ code: z.literal(EDepartmentStaffIssue.ActiveEmployees), count: z.number() }),
  z.object({ code: z.literal(EDepartmentStaffIssue.Head) }),
]) satisfies z.ZodType<TDepartmentStaffIssue>;

/** A select has no `null`: nothing chosen is `''`. */
const optionalId = z.string().transform((value) => value || null);

/**
 * The department form of FIN-01 Bảng 4.7, shared by "add" and "edit" (the code is read-only on
 * an edit). The design draws no sentence for an empty or a wrong box: the backend answers every
 * field at once (UC 4.7, step 3), and the dialog shows the one sentence it draws (3b).
 */
/** 3a: the code and the name are required; the key is one of the `department` namespace. */
const required = z.string().trim().min(1, { error: 'form.error.required' });

export const departmentFormSchema = z.object({
  code: required,
  name: required,
  parentId: optionalId,
  headEmployeeId: optionalId,
  /** Bảng 4.7 row 6 (QT-17 h): at most one department a company; the backend answers 3f. */
  isHrDepartment: z.boolean(),
}) satisfies z.ZodType<ICreateDepartmentInput>;

/** A new code holds the characters of `DEPARTMENT_CODE_PATTERN` only; a saved one never changes. */
export const newDepartmentFormSchema = departmentFormSchema.extend({
  code: required.regex(DEPARTMENT_CODE_PATTERN, { error: 'form.error.codeChars' }),
});

export type TDepartmentFormValues = z.input<typeof departmentFormSchema>;
export type TDepartmentFormInput = z.output<typeof departmentFormSchema>;
