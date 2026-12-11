import { EDepartmentStatus, ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  ICreateDepartmentInput,
  IDepartment,
  IDepartmentFormOptions,
  IDepartmentTree,
  IRecordHistoryEntry,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const departmentShape = {
  id: z.string(),
  code: z.string(),
  name: z.string(),
  parentId: z.string().nullable(),
  head: z.object({ employeeId: z.string(), name: z.string() }).nullable(),
  status: z.enum(EDepartmentStatus),
  updatedAt: z.string(),
};

export const departmentSchema = z.object(departmentShape) satisfies z.ZodType<IDepartment>;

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

export const recordHistoryPageSchema = paginatedSchema(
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

/** A select has no `null`: nothing chosen is `''`. */
const optionalId = z.string().transform((value) => value || null);

/**
 * The department form of FIN-01 Bảng 4.7, shared by "add" and "edit" (the code is read-only on
 * an edit). The design draws no sentence for an empty or a wrong box: the backend answers every
 * field at once (UC 4.7, step 3), and the dialog shows the one sentence it draws (3b).
 */
export const departmentFormSchema = z.object({
  code: z.string().trim(),
  name: z.string().trim(),
  parentId: optionalId,
  headEmployeeId: optionalId,
}) satisfies z.ZodType<ICreateDepartmentInput>;

export type TDepartmentFormValues = z.input<typeof departmentFormSchema>;
export type TDepartmentFormInput = z.output<typeof departmentFormSchema>;
