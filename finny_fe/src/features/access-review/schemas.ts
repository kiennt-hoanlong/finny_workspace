import {
  EAttentionNote,
  ECompanyRole,
  ELoginAttemptResult,
  ELoginMethod,
  EReviewAccountStatus,
  ESessionDevice,
  ESessionState,
} from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  IAccessReviewFilters,
  IAccessReviewPrintout,
  IAccessReviewRow,
  IReviewLoginAttempt,
  IReviewSession,
  ISessionReviewFilters,
} from '@finny/shared';

export const accessReviewRowSchema = z.object({
  key: z.string(),
  userId: z.string().nullable(),
  userName: z.string().nullable(),
  accountStatus: z.enum(EReviewAccountStatus).nullable(),
  companyId: z.string(),
  companyName: z.string(),
  role: z.enum(ECompanyRole).nullable(),
  roleName: z.string().nullable(),
  employeeLabel: z.string().nullable(),
  cashSourceLabel: z.string().nullable(),
  assignedByName: z.string().nullable(),
  assignedAt: z.string().nullable(),
  notes: z.array(z.enum(EAttentionNote)),
  // A backend from before the field does not say it.
  isRoleWithoutScreen: z.boolean().default(false),
}) satisfies z.ZodType<IAccessReviewRow>;

export const accessReviewPageSchema = paginatedSchema(accessReviewRowSchema);

export const accessReviewPrintoutSchema = z.object({
  printedAt: z.string(),
  rows: z.array(accessReviewRowSchema),
}) satisfies z.ZodType<IAccessReviewPrintout>;

export const accessReviewFiltersSchema = z.object({
  companies: z.array(z.object({ id: z.string(), name: z.string() })),
  roles: z.array(z.object({ role: z.enum(ECompanyRole), name: z.string() })),
}) satisfies z.ZodType<IAccessReviewFilters>;

export const reviewSessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  device: z.enum(ESessionDevice),
  browser: z.string().nullable(),
  ip: z.string().nullable(),
  workingCompanyName: z.string().nullable(),
  startedAt: z.string(),
  lastActivityAt: z.string(),
  endsBy: z.string(),
  state: z.enum(ESessionState),
  isCurrent: z.boolean(),
  canEnd: z.boolean(),
}) satisfies z.ZodType<IReviewSession>;

export const reviewSessionPageSchema = paginatedSchema(reviewSessionSchema);

export const sessionReviewFiltersSchema = z.object({
  users: z.array(z.object({ id: z.string(), name: z.string(), email: z.string() })),
}) satisfies z.ZodType<ISessionReviewFilters>;

export const reviewLoginAttemptSchema = z.object({
  id: z.string(),
  attemptedAt: z.string(),
  emailInput: z.string().nullable(),
  userName: z.string().nullable(),
  method: z.enum(ELoginMethod),
  result: z.enum(ELoginAttemptResult),
  failureReason: z.string().nullable(),
  ip: z.string(),
}) satisfies z.ZodType<IReviewLoginAttempt>;

export const reviewLoginAttemptPageSchema = paginatedSchema(reviewLoginAttemptSchema);
