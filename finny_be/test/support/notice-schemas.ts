import {
  ENoticeGroup,
  ENoticeOpening,
  ENoticeReason,
  ENoticeResendResult,
  ENoticeStatus,
  NOTICE_GENERAL_REASONS,
} from '@finny/shared';
import { z } from 'zod';

const moment = z.iso.datetime();

/** One row of `GET /notices`, exactly: a field more or less is a broken contract. */
export const noticeListItemSchema = z.strictObject({
  id: z.uuid(),
  createdAt: moment,
  recipientName: z.string(),
  companyName: z.string().nullable(),
  group: z.enum(ENoticeGroup),
  title: z.string(),
  status: z.enum(ENoticeStatus),
  reason: z.enum(ENoticeReason).nullable(),
  sentAt: moment.nullable(),
  readAt: moment.nullable(),
  canResend: z.boolean(),
  isBeingSent: z.boolean(),
  lostRoleName: z.string().nullable(),
});

export const noticeDetailSchema = noticeListItemSchema.extend({
  sentByRoleName: z.string().nullable(),
  eventKey: z.string(),
  body: z.string(),
  recordLabel: z.string().nullable(),
  autoRetries: z.number().int(),
  firstSilentAt: moment.nullable(),
  providerMessageId: z.string().nullable(),
  larkAccount: z.string().nullable(),
});

export const noticeFiltersSchema = z.strictObject({
  recipients: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
  companies: z.array(z.strictObject({ id: z.uuid(), code: z.string(), name: z.string() })),
  canResend: z.boolean(),
  warning: z.strictObject({ count: z.number().int(), since: moment }).nullable(),
});

export const noticeResendOutcomeSchema = z.strictObject({
  result: z.enum(ENoticeResendResult),
  reason: z.enum(ENoticeReason).nullable(),
  isPaused: z.boolean(),
});

export const noticeResendBatchSchema = z.strictObject({
  id: z.uuid(),
  total: z.number().int(),
  isFinished: z.boolean(),
  sent: z.number().int(),
  failed: z.number().int(),
  waiting: z.number().int(),
  stopped: z.number().int(),
  locked: z.number().int(),
  skipped: z.number().int(),
});

export const larkPauseWarningSchema = z
  .strictObject({
    since: moment,
    reason: z.enum(NOTICE_GENERAL_REASONS),
    waitingCount: z.number().int(),
  })
  .nullable();

export const noticeOpeningSchema = z.strictObject({
  result: z.enum(ENoticeOpening),
  path: z.string().nullable(),
  switchTo: z.strictObject({ id: z.uuid(), name: z.string() }).nullable(),
  recordLabel: z.string().nullable(),
});
