import {
  EDiscrepancyField,
  EDiscrepancyPartyKind,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  EEntrySide,
  EReconciliationRunKind,
  EReconciliationRunStatus,
} from '@finny/shared';
import { z } from 'zod';

import { codedRefSchema, paginatedSchema, userRefSchema } from '@/lib';

import type {
  IBalanceDiscrepancy,
  IDiscrepancyAttachment,
  IDiscrepancyParty,
  IDiscrepancySubject,
  IOpenDiscrepancyGroup,
  IReconciliationRun,
  IReconciliationRunDetail,
  IReconciliationRunRef,
  IResolvedDiscrepancies,
  ISidedAmount,
  TDiscrepancyPeriod,
} from '@finny/shared';

const momentSchema = z.iso.datetime();
const calendarDaySchema = z.iso.date();

const sidedAmountSchema = z.object({
  side: z.enum(EEntrySide),
  amount: z.number(),
}) satisfies z.ZodType<ISidedAmount>;

const runRefSchema = z.object({
  id: z.string(),
  kind: z.enum(EReconciliationRunKind),
  startedAt: momentSchema,
  triggeredBy: userRefSchema.nullable(),
}) satisfies z.ZodType<IReconciliationRunRef>;

/** A row of the list of runs, and what "Tính lại số dư từ sổ" answers at once. */
export const reconciliationRunSchema = runRefSchema.extend({
  status: z.enum(EReconciliationRunStatus),
  finishedAt: momentSchema.nullable(),
  discrepancyCount: z.number().nullable(),
  openDiscrepancyCount: z.number(),
  note: z.string().nullable(),
}) satisfies z.ZodType<IReconciliationRun>;

export const reconciliationRunPageSchema = paginatedSchema(reconciliationRunSchema);

const periodSchema = z.object({
  id: z.string(),
  startDate: calendarDaySchema,
  endDate: calendarDaySchema,
}) satisfies z.ZodType<TDiscrepancyPeriod>;

const partySchema = codedRefSchema.extend({
  kind: z.enum(EDiscrepancyPartyKind),
}) satisfies z.ZodType<IDiscrepancyParty>;

const attachmentSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  sizeBytes: z.number(),
}) satisfies z.ZodType<IDiscrepancyAttachment>;

const subjectSchema = z.object({
  period: periodSchema,
  account: codedRefSchema,
  party: partySchema.nullable(),
  payrollMasked: z.boolean(),
  storedClosing: sidedAmountSchema,
  recomputedClosing: sidedAmountSchema,
  difference: z.number(),
  attachments: z.array(attachmentSchema),
}) satisfies z.ZodType<IDiscrepancySubject>;

const balanceDiscrepancySchema = subjectSchema.extend({
  id: z.string(),
  mismatchedFields: z.array(z.enum(EDiscrepancyField)),
  storedDebit: z.number(),
  recomputedDebit: z.number(),
  storedCredit: z.number(),
  recomputedCredit: z.number(),
  status: z.enum(EDiscrepancyStatus),
  resolution: z.enum(EDiscrepancyResolution).nullable(),
  note: z.string().nullable(),
  resolvedBy: userRefSchema.nullable(),
  resolvedAt: momentSchema.nullable(),
  closedByRun: runRefSchema.nullable(),
}) satisfies z.ZodType<IBalanceDiscrepancy>;

/** A run with one page of the lines asked for: the ones it found, or the ones it closed. */
export const reconciliationRunDetailSchema = reconciliationRunSchema.extend({
  closedDiscrepancyCount: z.number(),
  openPeriods: z.array(periodSchema),
  discrepancies: paginatedSchema(balanceDiscrepancySchema),
}) satisfies z.ZodType<IReconciliationRunDetail>;

const openDiscrepancyGroupSchema = subjectSchema.extend({
  discrepancyId: z.string(),
  firstRun: runRefSchema,
  lastRun: runRefSchema,
}) satisfies z.ZodType<IOpenDiscrepancyGroup>;

/** "Dòng chưa xử lý": `meta.total` is the number on the tab. */
export const openDiscrepancyPageSchema = paginatedSchema(openDiscrepancyGroupSchema);

export const resolvedDiscrepanciesSchema = z.object({
  closedCount: z.number(),
}) satisfies z.ZodType<IResolvedDiscrepancies>;
