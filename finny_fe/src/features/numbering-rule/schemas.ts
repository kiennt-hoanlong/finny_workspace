import {
  ENumberingChoiceStatus,
  ENumberResetCycle,
  findNumberingIssues,
  NUMBERING_LATEST_NUMBER_MAX_LENGTH,
  NUMBERING_PATTERN_MAX_LENGTH,
  NUMBERING_PREFIX_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import { dayTextSchema } from '@/lib';

import { getNumberingIssueField, getNumberingIssueKey } from './numbering-view';

import type { INumberingRow, INumberingRuleView, INumberingScreen } from '@finny/shared';

export const numberingRuleViewSchema = z.object({
  id: z.string().nullable(),
  prefix: z.string(),
  pattern: z.string(),
  seqLength: z.number(),
  resetCycle: z.enum(ENumberResetCycle),
  startNumber: z.number(),
  effectiveFrom: z.string().nullable(),
  effectiveTo: z.string().nullable(),
  choiceStatus: z.enum(ENumberingChoiceStatus),
  isLocked: z.boolean(),
  sampleNumber: z.string(),
}) satisfies z.ZodType<INumberingRuleView>;

export const numberingRowSchema = z.object({
  voucherType: z.object({ id: z.string(), code: z.string(), name: z.string() }).nullable(),
  rules: z.array(numberingRuleViewSchema),
  lastIssuedNumber: z.string().nullable(),
  lastIssued: z.number().nullable(),
}) satisfies z.ZodType<INumberingRow>;

export const numberingScreenSchema = z.object({
  rows: z.array(numberingRowSchema),
  suggestedTypeCount: z.number(),
}) satisfies z.ZodType<INumberingScreen>;

/** What Thiết lập needs of a voucher type: its own suggestion, the first way (QT-72 b). */
export const voucherTypeNumberingSchema = z.object({
  defaultPrefix: z.string().nullable(),
  suggestedPattern: z.string().nullable(),
  suggestedSeqLength: z.number().nullable(),
  defaultResetCycle: z.enum(ENumberResetCycle),
});

/** MSG-CHUNG-14: the field is named as the form labels it. */
const REQUIRED = 'numberingRule:error.required';

/** The text left in "Mẫu số" that no pattern can be read from: "Lưu" waits until there is none. */
export const patternUnreadSchema = z
  .string()
  .max(0, { error: 'numberingRule:error.patternUnread' });

/**
 * Bảng 4.17a. The checks of 4.17 5a to 5f and 5h run before sending, with the same function the
 * backend runs, and tell their sentence under the field they concern.
 */
export const numberingRuleFormSchema = z
  .object({
    latestNumber: z.string().max(NUMBERING_LATEST_NUMBER_MAX_LENGTH),
    prefix: z.string().max(NUMBERING_PREFIX_MAX_LENGTH),
    pattern: z
      .string()
      .max(NUMBERING_PATTERN_MAX_LENGTH, { error: 'numberingRule:error.patternTooLong' }),
    patternUnread: patternUnreadSchema,
    seqLength: z.number().nullable(),
    resetCycle: z.enum(ENumberResetCycle),
    startNumber: z.number().nullable(),
    effectiveFrom: dayTextSchema.min(1, REQUIRED),
  })
  .superRefine((values, context) => {
    const issues = findNumberingIssues({
      prefix: values.prefix,
      pattern: values.pattern,
      seqLength: values.seqLength ?? 0,
      resetCycle: values.resetCycle,
      startNumber: values.startNumber ?? 0,
    });
    issues.forEach((found) => {
      const field = getNumberingIssueField(found.issue);
      // The pattern is not known yet: the text not read is told alone.
      if (field === 'pattern' && values.patternUnread !== '') return;
      context.addIssue({
        code: 'custom',
        path: [field],
        message: getNumberingIssueKey(found),
      });
    });
  });

export type TNumberingRuleFormValues = z.infer<typeof numberingRuleFormSchema>;
