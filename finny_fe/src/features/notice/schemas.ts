import {
  ENoticeGroup,
  ENoticeOpening,
  ENoticeReason,
  ENoticeResendResult,
  ENoticeStatus,
  NOTICE_GENERAL_REASONS,
} from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  ILarkPauseWarning,
  INoticeDetail,
  INoticeFilters,
  INoticeListItem,
  INoticeOpening,
  INoticeResendBatch,
  INoticeResendOutcome,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const noticeListItemShape = {
  id: z.string(),
  createdAt: z.string(),
  recipientName: z.string(),
  companyName: z.string().nullable(),
  group: z.enum(ENoticeGroup),
  title: z.string(),
  status: z.enum(ENoticeStatus),
  reason: z.enum(ENoticeReason).nullable(),
  sentAt: z.string().nullable(),
  readAt: z.string().nullable(),
  canResend: z.boolean(),
  isBeingSent: z.boolean(),
  lostRoleName: z.string().nullable(),
};

export const noticeListItemSchema = z.object(
  noticeListItemShape,
) satisfies z.ZodType<INoticeListItem>;

export const noticePageSchema = paginatedSchema(noticeListItemSchema);

export const noticeDetailSchema = z.object({
  ...noticeListItemShape,
  sentByRoleName: z.string().nullable(),
  eventKey: z.string(),
  body: z.string(),
  recordLabel: z.string().nullable(),
  autoRetries: z.number(),
  firstSilentAt: z.string().nullable(),
  providerMessageId: z.string().nullable(),
  larkAccount: z.string().nullable(),
}) satisfies z.ZodType<INoticeDetail>;

export const noticeFiltersSchema = z.object({
  recipients: z.array(z.object({ id: z.string(), name: z.string() })),
  companies: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() })),
  canResend: z.boolean(),
  warning: z.object({ count: z.number(), since: z.string() }).nullable(),
}) satisfies z.ZodType<INoticeFilters>;

export const noticeResendOutcomeSchema = z.object({
  result: z.enum(ENoticeResendResult),
  reason: z.enum(ENoticeReason).nullable(),
  isPaused: z.boolean(),
}) satisfies z.ZodType<INoticeResendOutcome>;

export const noticeResendBatchSchema = z.object({
  id: z.string(),
  total: z.number(),
  isFinished: z.boolean(),
  sent: z.number(),
  failed: z.number(),
  waiting: z.number(),
  stopped: z.number(),
  locked: z.number(),
  skipped: z.number(),
}) satisfies z.ZodType<INoticeResendBatch>;

export const noticeOpeningSchema = z.object({
  result: z.enum(ENoticeOpening),
  path: z.string().nullable(),
  switchTo: z.object({ id: z.string(), name: z.string() }).nullable(),
  recordLabel: z.string().nullable(),
}) satisfies z.ZodType<INoticeOpening>;

export const larkPauseWarningSchema = z
  .object({
    since: z.string(),
    reason: z.enum(NOTICE_GENERAL_REASONS),
    waitingCount: z.number(),
  })
  .nullable() satisfies z.ZodType<ILarkPauseWarning | null>;
