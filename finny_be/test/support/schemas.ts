import {
  ELoginNotice,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  EUserRole,
  IBank,
  ICodedRef,
  ILoginResult,
  IPaginationMeta,
  IPartner,
  IPartnerBankAccount,
  IPartnerDuplicateGroup,
  IPartnerGroup,
  ITokenPair,
  IUser,
  IWorkingCompany,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  TSessionUser,
} from '@finny/shared';
import { z } from 'zod';

/**
 * What the suite reads from responses, checked at run time against the contract in @finny/shared:
 * a field renamed on one side only fails here, not in the frontend.
 */
export const tokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<ITokenPair>;

export const userSchema = z.strictObject({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: z.enum([EUserRole.User, EUserRole.Admin]),
  emailVerifiedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IUser>;

export const workingCompanySchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  isActive: z.boolean(),
}) satisfies z.ZodType<IWorkingCompany>;

export const sessionUserSchema = userSchema.extend({
  activeCompany: workingCompanySchema.nullable(),
  mustChangePassword: z.boolean(),
  permissions: z.array(z.string()),
}) satisfies z.ZodType<TSessionUser>;

export const loginResultSchema = tokenPairSchema.extend({
  user: sessionUserSchema,
  notice: z
    .strictObject({ code: z.enum(ELoginNotice), defaultCompanyName: z.string().nullable() })
    .nullable(),
}) satisfies z.ZodType<ILoginResult>;

/** `meta` of a page, next to `data` in the body. */
export const pageMetaSchema = z.strictObject({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
}) satisfies z.ZodType<IPaginationMeta>;

const codedRefSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
}) satisfies z.ZodType<ICodedRef>;

export const partnerSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  aliases: z.array(z.string()),
  kind: z.enum([EPartnerKind.Organization, EPartnerKind.Individual]),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  taxCode: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.email().nullable(),
  contactName: z.string().nullable(),
  receivableCreditDays: z.number().int().nonnegative().nullable(),
  payableCreditDays: z.number().int().nonnegative().nullable(),
  note: z.string().nullable(),
  status: z.enum([EPartnerStatus.Active, EPartnerStatus.Inactive, EPartnerStatus.Merged]),
  source: z.enum([EPartnerSource.Manual, EPartnerSource.Excel]),
  internalCompany: codedRefSchema.nullable(),
  mergedInto: codedRefSchema.nullable(),
  groups: z.array(codedRefSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IPartner>;

export const partnerDuplicateGroupSchema = z.strictObject({
  taxCode: z.string(),
  partners: z.array(partnerSchema).min(2),
}) satisfies z.ZodType<IPartnerDuplicateGroup>;

export const partnerGroupSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  isActive: z.boolean(),
  partnerCount: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IPartnerGroup>;

export const bankSchema = z.strictObject({
  id: z.uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  swiftCode: z
    .string()
    .regex(/^[A-Z0-9]{8}([A-Z0-9]{3})?$/)
    .nullable(),
}) satisfies z.ZodType<IBank>;

export const partnerBankAccountSchema = z.strictObject({
  id: z.uuid(),
  bank: bankSchema,
  accountNo: z.string().regex(PARTNER_BANK_ACCOUNT_NO_PATTERN),
  accountHolder: z.string().nullable(),
  branch: z.string().nullable(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IPartnerBankAccount>;
