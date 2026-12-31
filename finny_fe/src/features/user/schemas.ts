import {
  ECompanyRole,
  ELastHolderKind,
  EMAIL_MAX_LENGTH,
  EUserAccountStatus,
  EUserStandingKind,
  PHONE_MAX_LENGTH,
  PHONE_PATTERN,
  USER_NAME_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import { workingCompanySchema } from '@/features/auth';
import { larkLinkSchema } from '@/features/lark-link';
import { profileRoleSchema } from '@/features/profile';
import { paginatedSchema } from '@/lib';

import type {
  ICreatedUser,
  ITemporaryPasswordIssue,
  IUpdateUserInput,
  IUserDetail,
  IUserListFilters,
  IUserListItem,
  IUserLockResult,
  IUserRoleLabel,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const userRoleLabelSchema = z.object({
  role: z.enum(ECompanyRole),
  roleName: z.string(),
}) satisfies z.ZodType<IUserRoleLabel>;

export const userListItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  departmentName: z.string().nullable(),
  roles: z.array(userRoleLabelSchema),
  lastLoginAt: z.string().nullable(),
  // The backend release before this one does not send it.
  temporaryPasswordUntil: z.string().nullable().default(null),
  status: z.enum(EUserAccountStatus),
}) satisfies z.ZodType<IUserListItem>;

export const userPageSchema = paginatedSchema(userListItemSchema);

export const userListFiltersSchema = z.object({
  departments: z.array(z.object({ id: z.string(), name: z.string() })),
  roles: z.array(userRoleLabelSchema),
}) satisfies z.ZodType<IUserListFilters>;

export const userDetailSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  defaultCompanyId: z.string().nullable(),
  selectableCompanies: z.array(workingCompanySchema),
  status: z.enum(EUserAccountStatus),
  lockedAt: z.string().nullable(),
  lastLoginAt: z.string().nullable(),
  departmentName: z.string().nullable(),
  jobTitle: z.string().nullable(),
  temporaryLocks: z.array(
    z.object({
      ip: z.string(),
      lockedAt: z.string(),
      lockedUntil: z.string(),
      failedAttempts: z.number(),
    }),
  ),
  resignations: z.array(
    z.object({ employeeCode: z.string(), companyName: z.string(), resignationDate: z.string() }),
  ),
  hasResigned: z.boolean(),
  updatedAt: z.string(),
  isSelf: z.boolean(),
  openSessionCount: z.number(),
  roles: z.array(profileRoleSchema),
  larkLink: larkLinkSchema.nullable(),
  actions: z.object({
    canEdit: z.boolean(),
    canChangeEmail: z.boolean(),
    canReissuePassword: z.boolean(),
    canLock: z.boolean(),
    canUnlock: z.boolean(),
    isUnlockByDocumentOnly: z.boolean(),
    canRemoveTempLock: z.boolean(),
    canEmergencyLock: z.boolean(),
    canEndSessions: z.boolean(),
    canRemoveLarkLink: z.boolean(),
  }),
  // The backend release before this one does not send it.
  isReportViewerWithoutEmployee: z.boolean().default(false),
  lockBlockers: z.array(
    z.object({ kind: z.enum(ELastHolderKind), companyNames: z.array(z.string()) }),
  ),
  lastAdministratorOf: z.array(z.string()),
}) satisfies z.ZodType<IUserDetail>;

const temporaryPasswordIssueShape = {
  email: z.string(),
  validUntil: z.string(),
  isMailed: z.boolean(),
};

export const temporaryPasswordIssueSchema = z.object(
  temporaryPasswordIssueShape,
) satisfies z.ZodType<ITemporaryPasswordIssue>;

export const createdUserSchema = z.object({
  ...temporaryPasswordIssueShape,
  id: z.string(),
  name: z.string(),
}) satisfies z.ZodType<ICreatedUser>;

export const userLockResultSchema = z.object({
  endedSessionCount: z.number(),
  standings: z.array(
    z.object({
      kind: z.enum(EUserStandingKind),
      companyId: z.string(),
      companyName: z.string(),
      departmentId: z.string().nullable(),
      departmentName: z.string().nullable(),
      cashSourceId: z.string().nullable(),
      cashSourceLabel: z.string().nullable(),
    }),
  ),
}) satisfies z.ZodType<IUserLockResult>;

/** Messages of the user form: keys of the `user` namespace (FIN-01 UC 4.4, 3a, 3b and 3d). */
const REQUIRED = 'form.error.required';
const EMAIL_INVALID = 'form.error.emailInvalid';
const PHONE_INVALID = 'form.error.phoneInvalid';

/**
 * The user form of FIN-01 Bảng 4.4, shared by "add" and "edit". A new account has no default
 * company yet. An empty default company is `''`: a select has no `null`.
 */
export const userFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: REQUIRED })
    .max(EMAIL_MAX_LENGTH, { error: EMAIL_INVALID })
    .refine((value) => value === '' || z.email().safeParse(value).success, {
      error: EMAIL_INVALID,
    }),
  name: z
    .string()
    .trim()
    .min(1, { error: REQUIRED })
    .max(USER_NAME_MAX_LENGTH, { error: 'form.error.nameTooLong' }),
  phone: z
    .string()
    .trim()
    .max(PHONE_MAX_LENGTH, { error: PHONE_INVALID })
    .regex(PHONE_PATTERN, { error: PHONE_INVALID })
    .transform((value) => value || null),
  defaultCompanyId: z.string().transform((value) => value || null),
  // The editor's own password, asked for only when the email of someone else changes (QT-03b).
  password: z.string(),
}) satisfies z.ZodType<Omit<IUpdateUserInput, 'updatedAt'>>;

/**
 * The form of the edit dialog: the password is required once the email differs from the one of
 * `user`, unless the editor changes their own.
 */
export const composeEditUserFormSchema = ({
  email,
  isSelf,
}: Pick<IUserDetail, 'email' | 'isSelf'>) =>
  userFormSchema.refine(
    (values) =>
      isSelf || values.email.toLowerCase() === email.toLowerCase() || values.password !== '',
    { path: ['password'], error: REQUIRED },
  );

/** What the form holds while it is filled in: every box is a string, empty or not. */
export type TUserFormValues = z.input<typeof userFormSchema>;

/** What a valid form produces. */
export type TUserFormInput = z.output<typeof userFormSchema>;

/** Notices that travel to the account page in the navigation state, after a create or an edit. */
export const userNoticeStateSchema = z.object({
  userNotices: z.array(
    z.object({
      tone: z.enum(['success', 'warning', 'destructive']),
      text: z.string(),
      detail: z.string().optional(),
    }),
  ),
});
