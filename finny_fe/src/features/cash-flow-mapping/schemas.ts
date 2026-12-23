import { ECashFlowClassification, ECashFlowDirection } from '@finny/shared';
import { z } from 'zod';

import { EXCLUDED_INDICATOR } from './search-params';

import type {
  ICashFlowLookup,
  ICashFlowLookupQuery,
  ICashFlowMapping,
  ICashFlowMappingChoices,
  ICashFlowMappingInput,
} from '@finny/shared';

const codedRefSchema = z.object({ id: z.string(), code: z.string(), name: z.string() });

export const cashFlowMappingSchema = z.object({
  id: z.string(),
  direction: z.enum(ECashFlowDirection),
  contraAccount: codedRefSchema,
  sampleEntry: codedRefSchema.nullable(),
  indicator: codedRefSchema.nullable(),
  isSeeded: z.boolean(),
  updatedByName: z.string().nullable(),
  updatedAt: z.string(),
}) satisfies z.ZodType<ICashFlowMapping>;

export const cashFlowMappingListSchema = z.array(cashFlowMappingSchema);

export const cashFlowMappingChoicesSchema = z.object({
  indicators: z.array(codedRefSchema),
  sampleEntries: z.array(codedRefSchema),
}) satisfies z.ZodType<ICashFlowMappingChoices>;

export const cashFlowLookupSchema = z.object({
  classification: z.enum(ECashFlowClassification),
  indicator: codedRefSchema.nullable(),
  mapping: cashFlowMappingSchema.nullable(),
}) satisfies z.ZodType<ICashFlowLookup>;

/** What the form of Bảng 4.19a holds while it is filled in: an empty select holds ''. */
export interface ICashFlowMappingFormValues {
  direction: '' | ECashFlowDirection;
  contraAccountId: string;
  sampleEntryId: string;
  /** The id of a line of B03, or `EXCLUDED_INDICATOR`. */
  indicatorId: string;
}

const directionValue = z.union([z.literal(''), z.enum(ECashFlowDirection)]);
const orNull = z.string().transform((value) => (value === '' ? null : value));

/**
 * What "Lưu" sends. Nothing is refused here: the backend checks 5a to 5d before the empty fields of
 * 5e, in the order of the flowchart.
 */
export const cashFlowMappingFormSchema = z
  .object({
    direction: directionValue.transform((value) => (value === '' ? null : value)),
    contraAccountId: orNull,
    sampleEntryId: orNull,
    indicatorId: orNull,
  })
  .transform((values): ICashFlowMappingInput => {
    const isExcluded = values.indicatorId === EXCLUDED_INDICATOR;
    return { ...values, indicatorId: isExcluded ? null : values.indicatorId, isExcluded };
  }) satisfies z.ZodType<ICashFlowMappingInput, ICashFlowMappingFormValues>;

/** What "Thử tra" holds (4.19 bước 3). */
export interface ICashFlowLookupFormValues {
  direction: '' | ECashFlowDirection;
  accountId: string;
  sampleEntryId: string;
}

/** 3a, then 3b: only the first empty field is said. */
export const cashFlowLookupFormSchema = z
  .object({ direction: directionValue, accountId: z.string(), sampleEntryId: z.string() })
  .transform(({ direction, accountId, sampleEntryId }, ctx): ICashFlowLookupQuery => {
    if (direction === '') {
      ctx.addIssue({ code: 'custom', path: ['direction'], message: 'error.required.direction' });
      return z.NEVER;
    }
    if (accountId === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['accountId'],
        message: 'error.required.contraAccountId',
      });
      return z.NEVER;
    }
    return { direction, accountId, ...(sampleEntryId === '' ? {} : { sampleEntryId }) };
  }) satisfies z.ZodType<ICashFlowLookupQuery, ICashFlowLookupFormValues>;
