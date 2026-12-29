import {
  DEFAULT_SUGGESTED_PATTERN,
  EAuditModule,
  ECatalogStatus,
  ENumberingIssue,
  ENumberResetCycle,
  ERetentionPeriod,
  findNumberingIssues,
  NUMBERING_DEFAULT_SEQ_LENGTH,
  NUMBERING_PATTERN_MAX_LENGTH,
  NUMBERING_PREFIX_MAX_LENGTH,
  NUMBERING_SEQ_LENGTH_MAX,
  NUMBERING_SEQ_LENGTH_MIN,
  VOUCHER_TYPE_CODE_MAX_LENGTH,
  VOUCHER_TYPE_CODE_PATTERN,
  VOUCHER_TYPE_NAME_MAX_LENGTH,
  VOUCHER_TYPE_TT99_FORM_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import { getNumberingIssueKey, patternUnreadSchema } from '@/features/numbering-rule';

import { ATTACHMENT_RULE_NOTE_MAX_LENGTH } from './config';

import type {
  IVoucherAttachmentRule,
  IVoucherAttachmentRuleInput,
  IVoucherType,
  IVoucherTypeDetail,
  IVoucherTypeInput,
} from '@finny/shared';

export const voucherAttachmentRuleSchema = z.object({
  id: z.string(),
  company: z.object({ id: z.string(), name: z.string() }).nullable(),
  attachmentRequired: z.boolean(),
  note: z.string().nullable(),
  requiredSince: z.string().nullable(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IVoucherAttachmentRule>;

export const voucherTypeSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  defaultPrefix: z.string().nullable(),
  suggestedPattern: z.string(),
  suggestedSeqLength: z.number(),
  defaultResetCycle: z.enum(ENumberResetCycle),
  moduleCode: z.enum(EAuditModule).nullable(),
  tt99FormNo: z.string().nullable(),
  isCustomForm: z.boolean(),
  retention: z.enum(ERetentionPeriod),
  isDirectPosting: z.boolean(),
  isSystem: z.boolean(),
  status: z.enum(ECatalogStatus),
  attachmentRequired: z.boolean(),
  isUsed: z.boolean(),
  hasDocuments: z.boolean(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IVoucherType>;

export const voucherTypeListSchema = z.array(voucherTypeSchema);

export const voucherTypeDetailSchema = voucherTypeSchema.extend({
  attachmentRules: z.array(voucherAttachmentRuleSchema),
}) satisfies z.ZodType<IVoucherTypeDetail>;

/** The choices of "Mẫu tự thiết kế", a select in Figma 673:155700. */
export const CUSTOM_FORM_CHOICES = ['false', 'true'] as const;

/** What the form of Bảng 4.10a holds while it is typed in: selects and boxes hold text. */
export interface IVoucherTypeFormValues {
  code: string;
  name: string;
  defaultPrefix: string;
  moduleCode: '' | EAuditModule;
  tt99FormNo: string;
  isCustomForm: (typeof CUSTOM_FORM_CHOICES)[number];
  retention: '' | ERetentionPeriod;
  isDirectPosting: boolean;
  defaultResetCycle: ENumberResetCycle;
  suggestedPattern: string;
  /** The text left in the pattern box that cannot be read, else ''. */
  patternUnread: string;
  suggestedSeqLength: string;
}

const toNullable = (text: string): string | null => (text === '' ? null : text);

const optionalText = (max: number, tooLong: string) =>
  z.string().trim().max(max, { error: tooLong }).transform(toNullable);

// The two checks below are refinements, not transforms that give up: a field given up on would stop
// the checks across fields, and their sentences would wait for the next "Lưu" (FIN-01 mục 6
// dòng 8).

/** 5d: empty takes the default length; anything else is a whole number from 3 to 10. */
const seqLengthSchema = z
  .string()
  .trim()
  .refine(
    (text) => {
      const length = Number(text);
      const isInRange = length >= NUMBERING_SEQ_LENGTH_MIN && length <= NUMBERING_SEQ_LENGTH_MAX;
      return text === '' || (Number.isInteger(length) && isInRange);
    },
    { error: getNumberingIssueKey({ issue: ENumberingIssue.LengthOutOfRange }) },
  )
  .transform((text) => (text === '' ? null : Number(text)));

const retentionSchema = z
  .union([z.literal(''), z.enum(ERetentionPeriod)])
  .refine((retention) => retention !== '', { error: 'error.VOUCHER_TYPE_RETENTION_REQUIRED' })
  .pipe(z.enum(ERetentionPeriod));

type TVoucherTypeOutput = Omit<IVoucherTypeInput, 'acknowledgeMissingRegulation'>;

/**
 * 3d: the suggested numbering checked as 4.17 checks a rule, an empty pattern as the default one
 * (QT-43 d), so a default pattern with no prefix is 5f. 5d is the field's own check:
 * a length that broke it is still here as typed, and only its own issue is about it.
 */
const checkSuggestedNumbering = (input: TVoucherTypeOutput, ctx: z.RefinementCtx): void => {
  const issues = findNumberingIssues({
    prefix: input.defaultPrefix ?? '',
    pattern: input.suggestedPattern ?? DEFAULT_SUGGESTED_PATTERN,
    seqLength: input.suggestedSeqLength ?? NUMBERING_DEFAULT_SEQ_LENGTH,
    resetCycle: input.defaultResetCycle,
    startNumber: 1,
  });
  issues.forEach(({ issue, part }) => {
    if (issue === ENumberingIssue.LengthOutOfRange) return;
    const isPrefix = issue === ENumberingIssue.PrefixMissing;
    ctx.addIssue({
      code: 'custom',
      path: [isPrefix ? 'defaultPrefix' : 'suggestedPattern'],
      message: getNumberingIssueKey({ issue, part }),
    });
  });
};

/**
 * Bảng 4.10a with the checks the form can make before sending: 3c, 3d, 3g, 3i, the lengths and
 * the characters of a code (FIN-02 mục 2.3 dòng 15, the same rule as every catalogue code). The
 * messages are keys of the `voucherType` namespace.
 */
export const voucherTypeFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, { error: 'error.codeRequired' })
      .max(VOUCHER_TYPE_CODE_MAX_LENGTH, { error: 'error.codeTooLong' })
      .regex(VOUCHER_TYPE_CODE_PATTERN, { error: 'error.codeChars' }),
    name: z
      .string()
      .trim()
      .min(1, { error: 'error.VOUCHER_TYPE_NAME_REQUIRED' })
      .max(VOUCHER_TYPE_NAME_MAX_LENGTH, { error: 'error.nameTooLong' }),
    defaultPrefix: optionalText(NUMBERING_PREFIX_MAX_LENGTH, 'error.prefixTooLong'),
    moduleCode: z
      .union([z.literal(''), z.enum(EAuditModule)])
      .transform((module) => (module === '' ? null : module)),
    tt99FormNo: optionalText(VOUCHER_TYPE_TT99_FORM_MAX_LENGTH, 'error.tt99FormNoTooLong'),
    isCustomForm: z.enum(CUSTOM_FORM_CHOICES).transform((choice) => choice === 'true'),
    retention: retentionSchema,
    isDirectPosting: z.boolean(),
    defaultResetCycle: z.enum(ENumberResetCycle),
    suggestedPattern: optionalText(NUMBERING_PATTERN_MAX_LENGTH, 'error.patternTooLong'),
    patternUnread: patternUnreadSchema,
    suggestedSeqLength: seqLengthSchema,
  })
  .superRefine((input, ctx) => {
    // The pattern is not known yet: the text not read is told alone.
    if (input.patternUnread === '') checkSuggestedNumbering(input, ctx);
    if (input.isDirectPosting && input.retention === ERetentionPeriod.FiveYears) {
      ctx.addIssue({
        code: 'custom',
        path: ['retention'],
        message: 'error.VOUCHER_TYPE_RETENTION_TOO_SHORT',
      });
    }
  })
  .transform(({ patternUnread: _patternUnread, ...input }) => input) satisfies z.ZodType<
  TVoucherTypeOutput,
  IVoucherTypeFormValues
>;

/** Bảng 4.10b: what the rule dialog holds; the company only when a company's own rule is added. */
export interface IAttachmentRuleFormValues {
  companyId: string;
  attachmentRequired: boolean;
  note: string;
}

export const attachmentRuleFormSchema = z.object({
  companyId: z.string(),
  attachmentRequired: z.boolean(),
  note: optionalText(ATTACHMENT_RULE_NOTE_MAX_LENGTH, 'error.noteTooLong'),
}) satisfies z.ZodType<
  IVoucherAttachmentRuleInput & { companyId: string },
  IAttachmentRuleFormValues
>;

/** "Thêm quy định riêng": the company is required (R19). */
export const ownAttachmentRuleFormSchema = attachmentRuleFormSchema.extend({
  companyId: z.string().min(1, { error: 'error.companyRequired' }),
});
