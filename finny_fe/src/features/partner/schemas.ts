import {
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  normalizePartnerCode,
  normalizeTaxCode,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CODE_PATTERN,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  PARTNER_TAX_CODE_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  IBank,
  ICodedRef,
  ICreatePartnerInput,
  IPartner,
  IPartnerBankAccount,
  IPartnerDuplicateGroup,
  IPartnerGroup,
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
/** Shown with `{ max: PARTNER_CREDIT_DAYS_MAX }`. */
const CREDIT_DAYS = 'partner:form.error.creditDays';

/** A text box that may stay empty: blank means "none", which the backend stores as `null`. */
const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, { error: TOO_LONG })
    .transform((value) => value || null);

/**
 * A box of credit days (table 4.2, field 15): whole days, typed as text. Anything but digits is
 * refused, not read, so "7.5" or "1,5" never becomes 75 or 15 days. An empty box is `null`, no
 * term at the partner (QT-09); 0 is a term, payment on the day.
 */
const creditDays = z
  .string()
  .trim()
  .regex(/^\d*$/, { error: CREDIT_DAYS })
  .transform((value) => (value ? Number(value) : null))
  // `z.number` also refuses digits too many to hold, which read as Infinity.
  .pipe(
    z
      .number({ error: CREDIT_DAYS })
      .max(PARTNER_CREDIT_DAYS_MAX, { error: CREDIT_DAYS })
      .nullable(),
  );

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
    shortName: optionalText(PARTNER_SHORT_NAME_MAX_LENGTH),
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
    contactName: optionalText(PARTNER_CONTACT_NAME_MAX_LENGTH),
    receivableCreditDays: creditDays,
    payableCreditDays: creditDays,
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

/**
 * What the form holds while it is filled in: every box holds a string, empty or not, the credit
 * days included. The schema reads them when the form is checked.
 */
export type TPartnerFormValues = z.input<typeof partnerFormSchema>;

/** What a valid form produces: the body of `POST /partners`. */
export type TPartnerFormInput = z.output<typeof partnerFormSchema>;
