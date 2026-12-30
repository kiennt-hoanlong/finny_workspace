import {
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ECashFlowSkipReason,
  IBulkAssignCashFlowResult,
  ICashFlowLineDetail,
  ICashFlowLineListMeta,
  ICashFlowLineView,
} from '@finny/shared';
import { z } from 'zod';
import { codedRefSchema, pageMetaSchema } from './schemas';

/**
 * The answers of the FIN-13 routes of "Dòng tiền" (G6), checked against the contract of
 * @finny/shared with strict objects, as `journal-schemas.ts` does for the journal routes.
 */
const periodSchema = z.strictObject({
  id: z.uuid(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  isLocked: z.boolean(),
});

export const cashFlowLineViewSchema = z.strictObject({
  id: z.uuid(),
  version: z.number().int().nonnegative(),
  postingDate: z.iso.date(),
  entry: z.strictObject({
    id: z.uuid(),
    entryNumber: z.string(),
    documentNumber: z.string().nullable(),
  }),
  description: z.string().nullable(),
  cashAccount: codedRefSchema,
  cashSource: codedRefSchema.nullable(),
  contraAccountText: z.string(),
  direction: z.enum(ECashFlowDirection),
  amount: z.number().int().positive(),
  classification: z.enum(ECashFlowClassification),
  indicator: codedRefSchema.nullable(),
  source: z.enum(ECashFlowIndicatorSource),
  isInternal: z.boolean(),
  period: periodSchema,
  canEdit: z.boolean(),
  payrollMasked: z.boolean(),
}) satisfies z.ZodType<ICashFlowLineView>;

export const cashFlowLinePageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(cashFlowLineViewSchema),
  meta: pageMetaSchema.extend({
    unclassified: z.strictObject({
      count: z.number().int().nonnegative(),
      amount: z.number().int().nonnegative(),
    }),
    unclassifiedByPeriod: z.array(
      z.strictObject({
        period: periodSchema,
        count: z.number().int().positive(),
        amount: z.number().int().positive(),
      }),
    ),
  }) satisfies z.ZodType<ICashFlowLineListMeta>,
});

export const cashFlowLineDetailSchema = cashFlowLineViewSchema.extend({
  assignment: z.strictObject({
    classification: z.enum(ECashFlowClassification),
    indicator: codedRefSchema.nullable(),
    basis: z.enum(ECashFlowAssignmentBasis),
    mappingLabels: z.array(z.string()),
  }),
  editedBy: z.strictObject({ id: z.uuid(), name: z.string() }).nullable(),
  editedAt: z.iso.datetime().nullable(),
  editReason: z.string().nullable(),
  group: z.strictObject({
    amount: z.number().int().positive(),
    parts: z.array(
      z.strictObject({
        id: z.uuid(),
        version: z.number().int().nonnegative(),
        partNo: z.number().int().positive(),
        amount: z.number().int().positive(),
        classification: z.enum(ECashFlowClassification),
        indicator: codedRefSchema.nullable(),
      }),
    ),
  }),
}) satisfies z.ZodType<ICashFlowLineDetail>;

const lineRefSchema = z.strictObject({ id: z.uuid(), version: z.number().int().nonnegative() });

export const bulkAssignResultSchema = z.strictObject({
  updated: z.array(lineRefSchema),
  skipped: z.array(
    z.strictObject({
      id: z.uuid(),
      reason: z.enum(ECashFlowSkipReason),
      entryNumber: z.string().nullable(),
      period: periodSchema.nullable(),
      changedByYou: z.boolean(),
    }),
  ),
}) satisfies z.ZodType<IBulkAssignCashFlowResult>;
