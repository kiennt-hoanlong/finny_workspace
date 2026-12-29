import {
  CONTROL_REASON_MAX_LENGTH,
  EAccountingPolicyKey,
  EControlSettingKey,
  ERegulationTopic,
  findControlSettingDefinition,
  findPolicyChoiceErrors,
  isPolicyValueAtLaw,
  POLICY_LEGAL_BASIS_MAX_LENGTH,
  POLICY_REASON_MAX_LENGTH,
  REGULATION_DOCUMENT_NO_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import { isDocumentFile, isFileTooLarge, storedFileSchema } from '@/features/stored-file';
import { dayTextSchema } from '@/lib';

import { toPolicyInputValue } from './format';

import type {
  IAccountingPolicyYear,
  IAccountingRegulation,
  IAccountingRegulationDetail,
  IControlSettings,
  IPolicyChoiceInput,
  IRegulationOption,
} from '@finny/shared';

export const regulationSchema = z.object({
  id: z.string(),
  documentNo: z.string(),
  issuedOn: z.string(),
  appliesFrom: z.string(),
  topic: z.enum(ERegulationTopic),
  content: z.string(),
  signedFile: storedFileSchema.nullable(),
  isMissingFile: z.boolean(),
  isReferenced: z.boolean(),
  isReferencedByPolicy: z.boolean(),
  unlockedAccountCodes: z.array(z.string()),
  updatedAt: z.string(),
}) satisfies z.ZodType<IAccountingRegulation>;

export const regulationListSchema = z.array(regulationSchema);

export const regulationDetailSchema = regulationSchema.extend({
  policyChoices: z.array(z.object({ year: z.number(), policyKey: z.string() })),
  accounts: z.array(z.object({ id: z.string(), code: z.string() })),
  replacedFiles: z.array(storedFileSchema.extend({ replacedAt: z.string() })),
}) satisfies z.ZodType<IAccountingRegulationDetail>;

export const regulationOptionListSchema = z.array(
  z.object({
    id: z.string(),
    documentNo: z.string(),
    topic: z.enum(ERegulationTopic),
    isMissingFile: z.boolean(),
  }) satisfies z.ZodType<IRegulationOption>,
);

export const policyYearSchema = z.object({
  fiscalYearId: z.string(),
  year: z.number(),
  isApplied: z.boolean(),
  choices: z.array(
    z.object({
      key: z.enum(EAccountingPolicyKey),
      value: z.string(),
      legalBasis: z.string(),
      regulation: z
        .object({ id: z.string(), documentNo: z.string(), isMissingFile: z.boolean() })
        .nullable(),
      reason: z.string().nullable(),
      isFixed: z.boolean(),
      isLocked: z.boolean(),
      isAtLaw: z.boolean(),
      updatedAt: z.string().nullable(),
    }),
  ),
}) satisfies z.ZodType<IAccountingPolicyYear>;

const controlSettingSchema = z.object({
  key: z.enum(EControlSettingKey),
  value: z.number(),
  pending: z
    .object({ requestId: z.string(), value: z.number(), canWithdraw: z.boolean() })
    .nullable(),
  updatedAt: z.string().nullable(),
});

export const controlSettingsSchema = z.object({
  parameters: z.array(controlSettingSchema),
  ceoOptions: z.array(controlSettingSchema),
  requiresCeoConfirmation: z.boolean(),
  canEditCeoOptions: z.boolean(),
}) satisfies z.ZodType<IControlSettings>;

const requiredText = (max: number) =>
  z.string().trim().min(1, 'validation.required').max(max, 'validation.tooLong');

/**
 * Bảng 4.7a. Dates are YYYY-MM-DD; 3d and 3e are the backend's, where today is the Vietnam day.
 * The file is a picked `File` until saved, then the stored one; a picked file over 20 MB (3f), or
 * no PDF nor photo, stops "Lưu", so the regulation is not saved and the file is never sent.
 */
export const regulationFormSchema = z.object({
  documentNo: requiredText(REGULATION_DOCUMENT_NO_MAX_LENGTH),
  issuedOn: dayTextSchema.min(1, 'validation.required'),
  appliesFrom: dayTextSchema.min(1, 'validation.required'),
  topic: z.enum(ERegulationTopic, { error: 'validation.required' }),
  content: z.string().trim().min(1, 'validation.required'),
  signedFile: z
    .union([z.instanceof(File), storedFileSchema])
    .nullable()
    .refine(
      (file) => !(file instanceof File) || isDocumentFile(file),
      'error.UPLOAD_FILE_TYPE_NOT_ALLOWED',
    )
    .refine((file) => !(file instanceof File && isFileTooLarge(file)), 'error.fileTooLarge'),
});

export type TRegulationFormValues = z.infer<typeof regulationFormSchema>;

const optionalText = (max: number) => z.string().trim().max(max, 'validation.tooLong');

const policyChoiceFormSchema = z.object({
  value: z.string().trim(),
  legalBasis: optionalText(POLICY_LEGAL_BASIS_MAX_LENGTH),
  regulationId: z.string(),
  reason: optionalText(POLICY_REASON_MAX_LENGTH),
});

export type TPolicyChoiceFormValues = z.infer<typeof policyChoiceFormSchema>;

/** The dialog of one choice as it is sent or kept; a value by law shows, and needs, no reason. */
export const toPolicyChoiceInput = (
  key: EAccountingPolicyKey,
  { value, legalBasis, regulationId, reason }: TPolicyChoiceFormValues,
): IPolicyChoiceInput => {
  const typed = toPolicyInputValue(key, value);
  return {
    value: typed,
    legalBasis,
    regulationId: regulationId || null,
    reason: isPolicyValueAtLaw(key, typed) ? null : reason || null,
  };
};

/** Lựa chọn bước 4, 5: 5a, 5c, 5e, 5f, 5g as the backend checks them; the message is the code. */
export const composePolicyChoiceFormSchema = (key: EAccountingPolicyKey) =>
  policyChoiceFormSchema.superRefine((values, context) => {
    findPolicyChoiceErrors(key, toPolicyChoiceInput(key, values)).forEach(({ field, code }) => {
      context.addIssue({ code: 'custom', path: [field], message: code });
    });
  });

const WHOLE_NUMBER = /^\d+$/;

/**
 * Tham số bước 2, 3a and Lựa chọn của Tổng giám đốc 3a: a whole number within Bảng 4.7d, 4.7e.
 * The reason is the form's own only while the confirmation is off (QT-83 g).
 */
export const composeControlSettingFormSchema = (
  key: EControlSettingKey,
  isReasonRequired: boolean,
) => {
  const { min, max } = findControlSettingDefinition(key);
  return z.object({
    value: z
      .string()
      .trim()
      .refine(
        (value) => WHOLE_NUMBER.test(value) && Number(value) >= min && Number(value) <= max,
        'validation.range',
      ),
    reason: isReasonRequired
      ? z
          .string()
          .trim()
          .min(1, 'validation.reason')
          .max(CONTROL_REASON_MAX_LENGTH, 'validation.tooLong')
      : z.string(),
  });
};

export type TControlSettingFormValues = z.infer<ReturnType<typeof composeControlSettingFormSchema>>;
