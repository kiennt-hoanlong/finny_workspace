import {
  EAssignBlock,
  EAuditModule,
  ECompanyRole,
  EHardLock,
  EPermissionAction,
  ERoleOptionBlock,
  ROLE_CONFLICT_CODES,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_NAME_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import type {
  IAssignedRole,
  ICompanyRoles,
  IRoleCellChange,
  IRoleConflict,
  IRoleMatrix,
  IRoleMatrixCell,
  IRoleMatrixPage,
  IRoleMatrixPreview,
  IRoleMatrixSaved,
  IRoleOption,
  IRoleSummary,
  IUpdateRoleInput,
} from '@finny/shared';

const assignedRoleSchema = z.object({
  role: z.enum(ECompanyRole),
  name: z.string(),
  assignedByName: z.string().nullable(),
  assignedAt: z.string(),
  headOfDepartmentNames: z.array(z.string()),
  canRemove: z.boolean(),
}) satisfies z.ZodType<IAssignedRole>;

const roleConflictSchema = z.object({
  code: z.enum(ROLE_CONFLICT_CODES),
  roles: z.array(z.enum(ECompanyRole)),
}) satisfies z.ZodType<IRoleConflict>;

const roleOptionSchema = z.object({
  role: z.enum(ECompanyRole),
  name: z.string(),
  block: z.enum(ERoleOptionBlock).nullable(),
  // The backend released before this field leaves it out: the save still answers with the conflict.
  conflict: roleConflictSchema.nullable().default(null),
}) satisfies z.ZodType<IRoleOption>;

export const companyRolesListSchema = z.array(
  z.object({
    companyId: z.string(),
    companyCode: z.string(),
    companyName: z.string(),
    isCompanyActive: z.boolean(),
    isDualRoleAllowed: z.boolean(),
    roles: z.array(assignedRoleSchema),
    options: z.array(roleOptionSchema),
    assignBlock: z.enum(EAssignBlock).nullable(),
  }) satisfies z.ZodType<ICompanyRoles>,
);

export const endedSessionsSchema = z.object({ endedCount: z.number() });

const roleSummarySchema = z.object({
  role: z.enum(ECompanyRole),
  name: z.string(),
  description: z.string().nullable(),
  holderCount: z.number(),
}) satisfies z.ZodType<IRoleSummary>;

export const roleMatrixPageSchema = z.object({
  roles: z.array(roleSummarySchema),
  canEdit: z.boolean(),
}) satisfies z.ZodType<IRoleMatrixPage>;

const cellChangeSchema = z.object({
  module: z.enum(EAuditModule),
  action: z.enum(EPermissionAction),
  isOn: z.boolean(),
}) satisfies z.ZodType<IRoleCellChange>;

export const roleMatrixSchema = z.object({
  role: z.enum(ECompanyRole),
  version: z.number(),
  cells: z.array(
    cellChangeSchema.extend({
      hardLock: z.enum(EHardLock).nullable(),
    }) satisfies z.ZodType<IRoleMatrixCell>,
  ),
  // The backend released before this field leaves it out: the save still answers with the refusal.
  isHeldByCaller: z.boolean().default(false),
}) satisfies z.ZodType<IRoleMatrix>;

export const roleMatrixPreviewSchema = z.object({
  switchedOn: z.array(cellChangeSchema),
  switchedOff: z.array(cellChangeSchema),
  affectedUserCount: z.number(),
}) satisfies z.ZodType<IRoleMatrixPreview>;

export const roleMatrixSavedSchema = z.object({
  switchedOnCount: z.number(),
  switchedOffCount: z.number(),
}) satisfies z.ZodType<IRoleMatrixSaved>;

/** The "Gán vai trò" dialog: at least one role (E15). */
export const assignRolesFormSchema = z.object({ roles: z.array(z.enum(ECompanyRole)).min(1) });

export type TAssignRolesForm = z.infer<typeof assignRolesFormSchema>;

/** What the boxes of "Sửa vai trò" hold. */
export interface IRoleFormValues {
  name: string;
  description: string;
}

/**
 * "Sửa vai trò" (FIN-01 Bảng 4.11e): an empty description is none. The messages are keys of the
 * `role` namespace (S1a, MSG-CHUNG-21).
 */
export const roleFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'edit.error.nameRequired')
    .max(ROLE_NAME_MAX_LENGTH, 'edit.error.tooLong'),
  description: z
    .string()
    .trim()
    .max(ROLE_DESCRIPTION_MAX_LENGTH, 'edit.error.tooLong')
    .transform((text) => (text === '' ? null : text)),
}) satisfies z.ZodType<IUpdateRoleInput, IRoleFormValues>;
