import {
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ECashFlowSkipReason,
} from '@finny/shared';
import { z } from 'zod';

import { accountingPeriodSchema, cashFlowLineSchema } from '@/features/journal';
import { codedRefSchema, paginationMetaSchema, userRefSchema } from '@/lib';

import type {
  IBulkAssignCashFlowResult,
  ICashFlowLineDetail,
  ICashFlowLineListMeta,
  ICashFlowLineRef,
  ICashFlowLineView,
  TCashFlowPeriod,
} from '@finny/shared';

import type { ICashFlowLinePage } from './types';

const calendarDaySchema = z.iso.date();
const momentSchema = z.iso.datetime();

const periodSchema = accountingPeriodSchema.pick({
  id: true,
  startDate: true,
  endDate: true,
  isLocked: true,
}) satisfies z.ZodType<TCashFlowPeriod>;

/** A row of "Dòng tiền" (route 6.1), and what 6.2 and 6.3 answer. */
export const cashFlowLineViewSchema = z.object({
  id: z.string(),
  version: z.number(),
  postingDate: calendarDaySchema,
  entry: z.object({
    id: z.string(),
    entryNumber: z.string(),
    documentNumber: z.string().nullable(),
  }),
  description: z.string().nullable(),
  cashAccount: codedRefSchema,
  cashSource: codedRefSchema.nullable(),
  contraAccountText: z.string(),
  direction: z.enum(ECashFlowDirection),
  amount: z.number(),
  classification: z.enum(ECashFlowClassification),
  indicator: codedRefSchema.nullable(),
  source: z.enum(ECashFlowIndicatorSource),
  isInternal: z.boolean(),
  period: periodSchema,
  canEdit: z.boolean(),
  payrollMasked: z.boolean(),
}) satisfies z.ZodType<ICashFlowLineView>;

const unclassifiedSchema = z.object({ count: z.number(), amount: z.number() });

const cashFlowLineListMetaSchema = paginationMetaSchema.extend({
  unclassified: unclassifiedSchema,
  // Not sent by a backend before v0.4.0.
  unclassifiedByPeriod: z.array(unclassifiedSchema.extend({ period: periodSchema })).default([]),
}) satisfies z.ZodType<ICashFlowLineListMeta>;

/** Route 6.1: one page of the cash lines of the periods asked for. */
export const cashFlowLinePageSchema = z.object({
  items: z.array(cashFlowLineViewSchema),
  meta: cashFlowLineListMetaSchema,
}) satisfies z.ZodType<ICashFlowLinePage>;

/** Route 6.5: one line, why it has its indicator, and the parts of its group. */
export const cashFlowLineDetailSchema = cashFlowLineViewSchema.extend({
  assignment: z.object({
    classification: z.enum(ECashFlowClassification),
    indicator: codedRefSchema.nullable(),
    basis: z.enum(ECashFlowAssignmentBasis),
    mappingLabels: z.array(z.string()),
  }),
  editedBy: userRefSchema.nullable(),
  editedAt: momentSchema.nullable(),
  editReason: z.string().nullable(),
  group: z.object({
    amount: z.number(),
    parts: z.array(
      cashFlowLineSchema.pick({
        id: true,
        version: true,
        partNo: true,
        amount: true,
        classification: true,
        indicator: true,
      }),
    ),
  }),
}) satisfies z.ZodType<ICashFlowLineDetail>;

/** Route 6.3: the rows of the new parts. */
export const cashFlowSplitSchema = z.array(cashFlowLineViewSchema);

const cashFlowLineRefSchema = z.object({
  id: z.string(),
  version: z.number(),
}) satisfies z.ZodType<ICashFlowLineRef>;

/** Route 6.4: the lines changed, and each line left as it was with why. */
export const bulkAssignCashFlowResultSchema = z.object({
  updated: z.array(cashFlowLineRefSchema),
  skipped: z.array(
    z.object({
      id: z.string(),
      reason: z.enum(ECashFlowSkipReason),
      entryNumber: z.string().nullable(),
      period: periodSchema.nullable(),
      // Not sent by a backend before v0.4.0.
      changedByYou: z.boolean().default(false),
    }),
  ),
}) satisfies z.ZodType<IBulkAssignCashFlowResult>;

const wholeDongSchema = z
  .string()
  .regex(/^\d+$/)
  .transform((text) => Number(text));

/** `mentions` of `CASH_FLOW_SPLIT_MISMATCH`: two whole amounts in dong, as text (chốt 6b A12). */
export const splitMismatchMentionsSchema = z.tuple([wholeDongSchema, wholeDongSchema]);
