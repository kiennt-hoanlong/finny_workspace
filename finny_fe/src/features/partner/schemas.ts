import {
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  normalizeBankAccountNo,
  normalizePartnerCode,
  normalizeTaxCode,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CODE_PATTERN,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  PARTNER_TAX_CODE_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  IBank,
  ICodedRef,
  ICreatePartnerBankAccountInput,
  ICreatePartnerInput,
  IPartner,
  IPartnerBankAccount,
  IPartnerDuplicateGroup,
  IPartnerGroup,
  IUpdatePartnerBankAccountInput,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const codedRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
}) satisfies z.ZodType<ICodedRef>;

export const partnerSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  aliases: z.array(z.string()),
  kind: z.enum(EPartnerKind),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  taxCode: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  contactName: z.string().nullable(),
  receivableCreditDays: z.number().nullable(),
  payableCreditDays: z.number().nullable(),
  note: z.string().nullable(),
  status: z.enum(EPartnerStatus),
  source: z.enum(EPartnerSource),
  internalCompany: codedRefSchema.nullable(),
  mergedInto: codedRefSchema.nullable(),
  groups: z.array(codedRefSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IPartner>;

export const partnerPageSchema = paginatedSchema(partnerSchema);

export const partnerDuplicateGroupSchema = z.object({
  taxCode: z.string(),
  partners: z.array(partnerSchema),
}) satisfies z.ZodType<IPartnerDuplicateGroup>;

export const partnerDuplicatePageSchema = paginatedSchema(partnerDuplicateGroupSchema);

const bankSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  shortName: z.string(),
  swiftCode: z.string().nullable(),
}) satisfies z.ZodType<IBank>;

export const bankListSchema = z.array(bankSchema);

export const partnerBankAccountSchema = z.object({
  id: z.string(),
  bank: bankSchema,
  accountNo: z.string(),
  accountHolder: z.string().nullable(),
  branch: z.string().nullable(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IPartnerBankAccount>;

export const partnerBankAccountListSchema = z.array(partnerBankAccountSchema);

export const partnerGroupSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  isActive: z.boolean(),
  partnerCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IPartnerGroup>;

export const partnerGroupPageSchema = paginatedSchema(partnerGroupSchema);

/** Messages of the partner form: i18n keys with their namespace, translated when they are shown. */
const REQUIRED = 'common:validation.required';
const TOO_LONG = 'partner:form.error.tooLong';

/** A text box that may stay empty: blank means "none", which the backend stores as `null`. */
const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, { error: TOO_LONG })
    .transform((value) => value || null);

/**
 * The partner form of design 4.2, shared by "add" and "edit". The code and the tax code leave in
 * their stored form, as the backend would turn them. `satisfies`: what the form produces must
 * stay a valid body for the backend.
 */
export const partnerFormSchema = z
  .object({
    code: z
      .string()
      .overwrite(normalizePartnerCode)
      .min(1, { error: REQUIRED })
      .max(PARTNER_CODE_MAX_LENGTH, { error: TOO_LONG })
      .regex(PARTNER_CODE_PATTERN, { error: 'partner:form.error.codeFormat' }),
    name: z
      .string()
      .trim()
      .min(1, { error: REQUIRED })
      .max(PARTNER_NAME_MAX_LENGTH, { error: TOO_LONG }),
    kind: z.enum(EPartnerKind),
    isCustomer: z.boolean(),
    isSupplier: z.boolean(),
    taxCode: z
      .string()
      .overwrite(normalizeTaxCode)
      .max(PARTNER_TAX_CODE_MAX_LENGTH, { error: TOO_LONG })
      .refine((value) => value === '' || PARTNER_TAX_CODE_PATTERN.test(value), {
        error: 'partner:form.error.taxCodeFormat',
      })
      .transform((value) => value || null),
    address: optionalText(PARTNER_ADDRESS_MAX_LENGTH),
    phone: optionalText(PARTNER_PHONE_MAX_LENGTH),
    email: z
      .string()
      .trim()
      .refine((value) => value === '' || z.email().safeParse(value).success, {
        error: 'common:validation.email',
      })
      .transform((value) => value || null),
  })
  // Design 4.2 marks "Tư cách" as required: a partner is a customer, a supplier or both.
  .refine(({ isCustomer, isSupplier }) => isCustomer || isSupplier, {
    path: ['isCustomer'],
    error: 'partner:form.error.roleRequired',
  })
  // "Bắt buộc với tổ chức": an individual may have no tax code.
  .refine(({ kind, taxCode }) => kind !== EPartnerKind.Organization || Boolean(taxCode), {
    path: ['taxCode'],
    error: 'partner:form.error.taxCodeRequired',
  }) satisfies z.ZodType<ICreatePartnerInput>;

/** What the form holds while it is filled in: every text box is a string, empty or not. */
export type TPartnerFormValues = z.input<typeof partnerFormSchema>;

/** What a valid form produces: the body of `POST /partners`. */
export type TPartnerFormInput = z.output<typeof partnerFormSchema>;

/**
 * Dialog "Thêm tài khoản" of design 4.5. The number leaves without its spaces, as the backend
 * stores it; the holder is required, as the design marks it.
 */
export const partnerBankAccountFormSchema = z.object({
  bankId: z.string().min(1, { error: REQUIRED }),
  accountNo: z
    .string()
    .overwrite(normalizeBankAccountNo)
    .min(1, { error: REQUIRED })
    .regex(PARTNER_BANK_ACCOUNT_NO_PATTERN, { error: 'partner:bank.error.accountNoFormat' }),
  accountHolder: z
    .string()
    .trim()
    .min(1, { error: REQUIRED })
    .max(PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH, { error: TOO_LONG }),
  branch: optionalText(PARTNER_BANK_BRANCH_MAX_LENGTH),
  isDefault: z.boolean(),
}) satisfies z.ZodType<ICreatePartnerBankAccountInput>;

export type TPartnerBankAccountFormValues = z.input<typeof partnerBankAccountFormSchema>;
export type TPartnerBankAccountFormInput = z.output<typeof partnerBankAccountFormSchema>;

/**
 * "Sửa tài khoản": the bank and the number do not change, so the form leaves them out. The holder
 * may not be cleared, even on an old account saved without one.
 */
export const partnerBankAccountEditFormSchema = partnerBankAccountFormSchema.pick({
  accountHolder: true,
  branch: true,
  isDefault: true,
}) satisfies z.ZodType<IUpdatePartnerBankAccountInput>;

export type TPartnerBankAccountEditFormValues = z.input<typeof partnerBankAccountEditFormSchema>;
export type TPartnerBankAccountEditFormInput = z.output<typeof partnerBankAccountEditFormSchema>;
