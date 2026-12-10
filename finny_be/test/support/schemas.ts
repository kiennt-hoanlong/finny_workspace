import {
  ECompanyRole,
  ELoginNotice,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  EPartnerDuplicateSignal,
  EPartnerIdentityField,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerKind,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerSearchMatchField,
  EPartnerSource,
  EPartnerStatus,
  EUserRole,
  IBank,
  ICodedRef,
  ICreatePartnerMergeSuggestionResult,
  ILoginResult,
  IPaginationMeta,
  IPartner,
  IPartnerBankAccount,
  IPartnerCodeChange,
  IPartnerCodeChangePreview,
  IPartnerDuplicateSuggestion,
  IPartnerGroup,
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  IPartnerListItem,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionSummary,
  IPartnerSaveMergeSuggestion,
  IPartnerSearchMatch,
  ISavedPartner,
  ITokenPair,
  IUser,
  IUserRef,
  IWorkingCompany,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  PARTNER_FOREIGN_BANK_ACCOUNT_NO_PATTERN,
  SWIFT_CODE_PATTERN,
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
  isAdministrator: z.boolean(),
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

const partnerSaveMergeSuggestionSchema = z.strictObject({
  id: z.uuid(),
  other: codedRefSchema,
}) satisfies z.ZodType<IPartnerSaveMergeSuggestion>;

export const partnerSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  aliases: z.array(z.string()),
  kind: z.enum([EPartnerKind.Organization, EPartnerKind.Individual]),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  isForeign: z.boolean(),
  taxCode: z.string().nullable(),
  identityNo: z.string().nullable(),
  otherIdentityNos: z.array(z.string()),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.email().nullable(),
  contactName: z.string().nullable(),
  receivableCreditDays: z.number().int().nonnegative().nullable(),
  payableCreditDays: z.number().int().nonnegative().nullable(),
  note: z.string().nullable(),
  status: z.enum([EPartnerStatus.Active, EPartnerStatus.Inactive, EPartnerStatus.Merged]),
  source: z.enum(EPartnerSource),
  internalCompany: codedRefSchema.nullable(),
  mergedInto: codedRefSchema.nullable(),
  groups: z.array(codedRefSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /** Only in the answer of a create or an edit: `savedPartnerSchema` requires it. */
  createdMergeSuggestions: z.array(partnerSaveMergeSuggestionSchema).optional(),
}) satisfies z.ZodType<IPartner>;

/** What `POST /partners` and `PATCH /partners/:id` answer. */
export const savedPartnerSchema = partnerSchema.extend({
  createdMergeSuggestions: z.array(partnerSaveMergeSuggestionSchema),
}) satisfies z.ZodType<ISavedPartner>;

const partnerSearchMatchSchema = z.strictObject({
  field: z.enum(EPartnerSearchMatchField),
  value: z.string(),
  bankName: z.string().nullable(),
}) satisfies z.ZodType<IPartnerSearchMatch>;

/** A row of `GET /partners`: the partner, and why a search found it. */
export const partnerListItemSchema = partnerSchema.extend({
  searchMatches: z.array(partnerSearchMatchSchema),
}) satisfies z.ZodType<IPartnerListItem>;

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
  foreignBank: z
    .strictObject({ name: z.string().min(1), swiftCode: z.string().regex(SWIFT_CODE_PATTERN) })
    .nullable(),
  // The account of a person comes back masked but for its last 4 characters (QT-34 a).
  accountNo: z.union([
    z.string().regex(PARTNER_BANK_ACCOUNT_NO_PATTERN),
    z.string().regex(PARTNER_FOREIGN_BANK_ACCOUNT_NO_PATTERN),
    z.string().regex(/^\*{1,30}[A-Z0-9]{4}$/),
  ]),
  accountHolder: z.string().nullable(),
  branch: z.string().nullable(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IPartnerBankAccount>;

const userRefSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
}) satisfies z.ZodType<IUserRef>;

const mergeSuggestionStatusSchema = z.enum([
  EPartnerMergeSuggestionStatus.Pending,
  EPartnerMergeSuggestionStatus.Merged,
  EPartnerMergeSuggestionStatus.Rejected,
]);

const mergeSuggestionSummaryFields = {
  id: z.uuid(),
  signals: z.array(z.enum(EPartnerDuplicateSignal)),
  origin: z.enum(EPartnerMergeSuggestionOrigin),
  createdBy: userRefSchema.nullable(),
  createdAt: z.iso.datetime(),
  status: mergeSuggestionStatusSchema,
};

export const partnerMergeSuggestionSummarySchema = z.strictObject({
  ...mergeSuggestionSummaryFields,
  first: codedRefSchema.extend({ status: partnerSchema.shape.status }),
  second: codedRefSchema.extend({ status: partnerSchema.shape.status }),
}) satisfies z.ZodType<IPartnerMergeSuggestionSummary>;

const mergeSideSchema = z.strictObject({
  partner: partnerSchema,
  bankAccounts: z.array(partnerBankAccountSchema),
  balances: z.array(
    z.strictObject({
      company: codedRefSchema.nullable(),
      receivable: z.number().nullable(),
      payable: z.number().nullable(),
      unpostedVoucherCount: z.number().int().nullable(),
    }),
  ),
  ifMerged: z.strictObject({
    unpostedVouchers: z.array(z.strictObject({ voucherType: z.string(), count: z.number() })),
    postedVoucherCount: z.number().int().nonnegative(),
    aliasesAdded: z.array(z.string()),
  }),
});

export const partnerMergeSuggestionSchema = z.strictObject({
  ...mergeSuggestionSummaryFields,
  first: mergeSideSchema,
  second: mergeSideSchema,
  suggestedKeepId: z.uuid(),
  identityMismatches: z.array(z.enum(EPartnerIdentityField)),
  isBlockedByInternalCompany: z.boolean(),
  decision: z
    .strictObject({
      decidedBy: userRefSchema.nullable(),
      decidedAt: z.iso.datetime(),
      rejectReason: z.string().nullable(),
      mergedElsewhereInto: codedRefSchema.nullable(),
      kept: codedRefSchema.nullable(),
      merged: codedRefSchema.nullable(),
      movedVoucherCount: z.number().int().nonnegative().nullable(),
      verificationNote: z.string().nullable(),
      misaCompanies: z.array(codedRefSchema),
    })
    .nullable(),
  viewer: z.strictObject({ canDecide: z.boolean() }),
}) satisfies z.ZodType<IPartnerMergeSuggestion>;

export const createPartnerMergeSuggestionResultSchema = z.strictObject({
  suggestion: partnerMergeSuggestionSchema,
  isExisting: z.boolean(),
}) satisfies z.ZodType<ICreatePartnerMergeSuggestionResult>;

const codeChangeCompanySchema = codedRefSchema.extend({ isActive: z.boolean() });

const codeChangeStepRoleSchema = z.enum(PARTNER_CODE_CHANGE_STEP_ROLES);

const codeChangeStepSchema = z.strictObject({
  role: codeChangeStepRoleSchema,
  company: codedRefSchema,
  status: z.enum(EPartnerCodeChangeStepStatus),
  skipReason: z.enum(EPartnerCodeChangeSkipReason).nullable(),
  decidedBy: userRefSchema.nullable(),
  decidedAt: z.iso.datetime().nullable(),
  rejectReason: z.string().nullable(),
});

export const partnerCodeChangeSchema = z.strictObject({
  id: z.uuid(),
  partner: codedRefSchema,
  oldCode: z.string(),
  newCode: z.string(),
  reason: z.string(),
  status: z.enum(EPartnerCodeChangeStatus),
  company: codeChangeCompanySchema,
  submittedBy: userRefSchema,
  submitterRoles: z.array(z.enum(ECompanyRole)),
  submittedAt: z.iso.datetime(),
  closedAt: z.iso.datetime().nullable(),
  steps: z.array(codeChangeStepSchema),
  mergedInto: codedRefSchema.nullable(),
  isPartnerDeleted: z.boolean(),
  misaCompanies: z.array(codedRefSchema),
  viewer: z.strictObject({
    canWithdraw: z.boolean(),
    decidableRole: codeChangeStepRoleSchema.nullable(),
  }),
}) satisfies z.ZodType<IPartnerCodeChange>;

export const partnerCodeChangePreviewSchema = z.strictObject({
  company: codeChangeCompanySchema,
  steps: z.array(
    z.strictObject({
      role: codeChangeStepRoleSchema,
      company: codedRefSchema,
      skipReason: z.enum(EPartnerCodeChangeSkipReason).nullable(),
    }),
  ),
}) satisfies z.ZodType<IPartnerCodeChangePreview>;

export const partnerDuplicateSuggestionSchema = z.strictObject({
  partner: codedRefSchema.extend({
    taxCode: z.string().nullable(),
    address: z.string().nullable(),
    status: partnerSchema.shape.status,
    isInternal: z.boolean(),
  }),
  signals: z.array(z.enum(EPartnerDuplicateSignal)).nonempty(),
  matchedMerged: codedRefSchema.nullable(),
}) satisfies z.ZodType<IPartnerDuplicateSuggestion>;

export const partnerImportSchema = z.strictObject({
  id: z.uuid(),
  source: z.enum(EPartnerImportSource),
  fileName: z.string().nullable(),
  externalSystem: z.string().nullable(),
  createdAt: z.iso.datetime(),
  createdBy: userRefSchema.nullable(),
  status: z.enum(EPartnerImportStatus),
  totalRows: z.number().int().positive(),
  lastRowNumber: z.number().int().positive(),
  importedCount: z.number().int().nonnegative(),
  errorCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
  pendingCount: z.number().int().nonnegative(),
  failedAtRowNumber: z.number().int().positive().nullable(),
  hasSourceFile: z.literal(false),
}) satisfies z.ZodType<IPartnerImport>;

export const partnerImportRowSchema = z.strictObject({
  id: z.uuid(),
  importId: z.uuid(),
  rowNumber: z.number().int().positive(),
  result: z.enum(EPartnerImportRowResult).nullable(),
  reason: z
    .strictObject({
      code: z.enum(EPartnerImportRowReason),
      column: z.enum(EPartnerImportColumn).nullable(),
      value: z.string().nullable(),
    })
    .nullable(),
  cells: z.partialRecord(z.enum(EPartnerImportColumn), z.string()),
  partner: codedRefSchema.nullable(),
  isCodeAssigned: z.boolean(),
  suggestions: z.array(partnerDuplicateSuggestionSchema),
}) satisfies z.ZodType<IPartnerImportRow>;

export const partnerImportPendingRowSchema = partnerImportRowSchema.extend({
  import: partnerImportSchema.pick({
    id: true,
    source: true,
    fileName: true,
    externalSystem: true,
    createdAt: true,
  }),
}) satisfies z.ZodType<IPartnerImportPendingRow>;
