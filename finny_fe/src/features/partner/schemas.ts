import {
  ECompanyRole,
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
  EPartnerSource,
  EPartnerStatus,
  normalizeBankAccountNo,
  normalizePartnerCode,
  normalizeTaxCode,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CODE_PATTERN,
  PARTNER_MERGE_REJECT_REASON_MAX_LENGTH,
  PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH,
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
  IConfirmPartnerMergeInput,
  ICreatePartnerBankAccountInput,
  ICreatePartnerInput,
  ICreatePartnerMergeSuggestionInput,
  ICreatePartnerMergeSuggestionResult,
  IPartner,
  IPartnerBankAccount,
  IPartnerCodeChange,
  IPartnerCodeChangePreview,
  IPartnerDuplicateSuggestion,
  IPartnerGroup,
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionSummary,
  IRejectPartnerMergeSuggestionInput,
  IUpdatePartnerBankAccountInput,
  IUserRef,
  TPartnerImportCells,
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

const userRefSchema = z.object({ id: z.string(), name: z.string() }) satisfies z.ZodType<IUserRef>;

export const partnerImportSchema = z.object({
  id: z.string(),
  source: z.enum(EPartnerImportSource),
  fileName: z.string().nullable(),
  externalSystem: z.string().nullable(),
  createdAt: z.string(),
  createdBy: userRefSchema.nullable(),
  status: z.enum(EPartnerImportStatus),
  totalRows: z.number(),
  lastRowNumber: z.number(),
  importedCount: z.number(),
  errorCount: z.number(),
  skippedCount: z.number(),
  pendingCount: z.number(),
  failedAtRowNumber: z.number().nullable(),
  hasSourceFile: z.boolean(),
}) satisfies z.ZodType<IPartnerImport>;

export const partnerImportPageSchema = paginatedSchema(partnerImportSchema);

const partnerImportCellsSchema = z.partialRecord(
  z.enum(EPartnerImportColumn),
  z.string(),
) satisfies z.ZodType<TPartnerImportCells>;

const partnerDuplicateSuggestionSchema = z.object({
  partner: codedRefSchema.extend({
    taxCode: z.string().nullable(),
    address: z.string().nullable(),
    status: z.enum(EPartnerStatus),
    isInternal: z.boolean(),
  }),
  signals: z.array(z.enum(EPartnerDuplicateSignal)),
  matchedMerged: codedRefSchema.nullable(),
}) satisfies z.ZodType<IPartnerDuplicateSuggestion>;

export const partnerImportRowSchema = z.object({
  id: z.string(),
  importId: z.string(),
  rowNumber: z.number(),
  result: z.enum(EPartnerImportRowResult).nullable(),
  reason: z
    .object({
      code: z.enum(EPartnerImportRowReason),
      column: z.enum(EPartnerImportColumn).nullable(),
      value: z.string().nullable(),
    })
    .nullable(),
  cells: partnerImportCellsSchema,
  partner: codedRefSchema.nullable(),
  isCodeAssigned: z.boolean(),
  suggestions: z.array(partnerDuplicateSuggestionSchema),
}) satisfies z.ZodType<IPartnerImportRow>;

export const partnerImportRowPageSchema = paginatedSchema(partnerImportRowSchema);

export const partnerImportRowListSchema = z.array(partnerImportRowSchema);

export const partnerImportPendingRowSchema = partnerImportRowSchema.extend({
  import: partnerImportSchema.pick({
    id: true,
    source: true,
    fileName: true,
    externalSystem: true,
    createdAt: true,
  }),
}) satisfies z.ZodType<IPartnerImportPendingRow>;

export const partnerImportPendingRowPageSchema = paginatedSchema(partnerImportPendingRowSchema);

const partnerCodeChangeCompanySchema = codedRefSchema.extend({ isActive: z.boolean() });

const partnerCodeChangeStepRoleSchema = z.enum(PARTNER_CODE_CHANGE_STEP_ROLES);

const partnerCodeChangeStepSchema = z.object({
  role: partnerCodeChangeStepRoleSchema,
  company: codedRefSchema,
  status: z.enum(EPartnerCodeChangeStepStatus),
  skipReason: z.enum(EPartnerCodeChangeSkipReason).nullable(),
  decidedBy: userRefSchema.nullable(),
  decidedAt: z.string().nullable(),
  rejectReason: z.string().nullable(),
});

export const partnerCodeChangeSchema = z.object({
  id: z.string(),
  partner: codedRefSchema,
  oldCode: z.string(),
  newCode: z.string(),
  reason: z.string(),
  status: z.enum(EPartnerCodeChangeStatus),
  company: partnerCodeChangeCompanySchema,
  submittedBy: userRefSchema,
  submitterRoles: z.array(z.enum(ECompanyRole)),
  submittedAt: z.string(),
  closedAt: z.string().nullable(),
  steps: z.array(partnerCodeChangeStepSchema),
  mergedInto: codedRefSchema.nullable(),
  misaCompanies: z.array(codedRefSchema),
  viewer: z.object({
    canWithdraw: z.boolean(),
    decidableRole: partnerCodeChangeStepRoleSchema.nullable(),
  }),
}) satisfies z.ZodType<IPartnerCodeChange>;

/** A partner's request waiting for approval: `null` when it has none. */
export const pendingPartnerCodeChangeSchema = partnerCodeChangeSchema.nullable();

export const partnerCodeChangePreviewSchema = z.object({
  company: partnerCodeChangeCompanySchema,
  steps: z.array(partnerCodeChangeStepSchema.pick({ role: true, company: true, skipReason: true })),
}) satisfies z.ZodType<IPartnerCodeChangePreview>;

const partnerMergeSuggestionPartnerRefSchema = codedRefSchema.extend({
  status: z.enum(EPartnerStatus),
});

export const partnerMergeSuggestionSummarySchema = z.object({
  id: z.string(),
  first: partnerMergeSuggestionPartnerRefSchema,
  second: partnerMergeSuggestionPartnerRefSchema,
  signals: z.array(z.enum(EPartnerDuplicateSignal)),
  origin: z.enum(EPartnerMergeSuggestionOrigin),
  createdBy: userRefSchema.nullable(),
  createdAt: z.string(),
  status: z.enum(EPartnerMergeSuggestionStatus),
}) satisfies z.ZodType<IPartnerMergeSuggestionSummary>;

export const partnerMergeSuggestionPageSchema = paginatedSchema(
  partnerMergeSuggestionSummarySchema,
);

const partnerMergeSideSchema = z.object({
  partner: partnerSchema,
  bankAccounts: z.array(partnerBankAccountSchema),
  balances: z.array(
    z.object({
      company: codedRefSchema.nullable(),
      receivable: z.number().nullable(),
      payable: z.number().nullable(),
      unpostedVoucherCount: z.number().nullable(),
    }),
  ),
  ifMerged: z.object({
    unpostedVouchers: z.array(z.object({ voucherType: z.string(), count: z.number() })),
    postedVoucherCount: z.number(),
    aliasesAdded: z.array(z.string()),
  }),
});

const partnerMergeDecisionSchema = z.object({
  decidedBy: userRefSchema.nullable(),
  decidedAt: z.string(),
  rejectReason: z.string().nullable(),
  mergedElsewhereInto: codedRefSchema.nullable(),
  kept: codedRefSchema.nullable(),
  merged: codedRefSchema.nullable(),
  movedVoucherCount: z.number().nullable(),
  verificationNote: z.string().nullable(),
  misaCompanies: z.array(codedRefSchema),
});

export const partnerMergeSuggestionSchema = partnerMergeSuggestionSummarySchema.extend({
  first: partnerMergeSideSchema,
  second: partnerMergeSideSchema,
  suggestedKeepId: z.string(),
  identityMismatches: z.array(z.enum(EPartnerIdentityField)),
  isBlockedByInternalCompany: z.boolean(),
  decision: partnerMergeDecisionSchema.nullable(),
  viewer: z.object({ canDecide: z.boolean() }),
}) satisfies z.ZodType<IPartnerMergeSuggestion>;

export const createPartnerMergeSuggestionResultSchema = z.object({
  suggestion: partnerMergeSuggestionSchema,
  isExisting: z.boolean(),
}) satisfies z.ZodType<ICreatePartnerMergeSuggestionResult>;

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

/** "Không phải một đối tượng" of design 4.9: the reason is required (exception 3a). */
export const partnerMergeRejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: 'partner:merge.reject.reasonRequired' })
    .max(PARTNER_MERGE_REJECT_REASON_MAX_LENGTH, { error: TOO_LONG }),
}) satisfies z.ZodType<IRejectPartnerMergeSuggestionInput>;

export type TPartnerMergeRejectValues = z.infer<typeof partnerMergeRejectSchema>;

interface IPartnerMergeConfirmRules {
  /** Code of the partner that is merged into the other, as stored. */
  mergedCode: string;
  /** The two partners' tax codes or document numbers differ (QT-13.2). */
  needsVerification: boolean;
}

/**
 * The "Xác nhận" card of design 4.9: the code of the partner being merged, typed again
 * (exception 3c), and a verification note when the identities differ (exception 3b). The code
 * leaves in its stored form, so "dt00131" confirms DT00131. The page adds the partner kept to
 * make the body of the confirm request.
 */
export const createPartnerMergeConfirmSchema = ({
  mergedCode,
  needsVerification,
}: IPartnerMergeConfirmRules) =>
  z.object({
    // The box shows only while the identities differ. A note left in it when it goes away is
    // neither checked nor sent.
    verificationNote: z
      .string()
      .trim()
      .refine((value) => !needsVerification || value !== '', {
        error: 'partner:merge.confirm.verificationRequired',
      })
      .refine(
        (value) => !needsVerification || value.length <= PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH,
        { error: TOO_LONG },
      )
      .transform((value) => (needsVerification && value !== '' ? value : undefined)),
    typedCode: z
      .string()
      .overwrite(normalizePartnerCode)
      .refine((value) => value === mergedCode, { error: 'partner:merge.confirm.codeMismatch' }),
  }) satisfies z.ZodType<Omit<IConfirmPartnerMergeInput, 'keepPartnerId'>>;

type TPartnerMergeConfirmSchema = ReturnType<typeof createPartnerMergeConfirmSchema>;

/** What the "Xác nhận" card holds while it is filled in. */
export type TPartnerMergeConfirmValues = z.input<TPartnerMergeConfirmSchema>;

/** What a valid "Xác nhận" card produces; the page adds the partner kept. */
export type TPartnerMergeConfirmInput = z.output<TPartnerMergeConfirmSchema>;

/**
 * The dialog "Đề xuất gộp" of design 4.9 Bước 2, opened on the page of `firstPartnerId`: the
 * partner to pair it with. That partner itself is refused as soon as it is picked (exception 1a).
 * A valid pick makes the body of the create request.
 */
export const createPartnerMergeSuggestSchema = (firstPartnerId: string) =>
  z
    .object({
      secondPartnerId: z
        .string()
        .min(1, { error: REQUIRED })
        .refine((id) => id !== firstPartnerId, { error: 'partner:merge.suggest.samePartner' }),
    })
    .transform(({ secondPartnerId }) => ({
      firstPartnerId,
      secondPartnerId,
    })) satisfies z.ZodType<ICreatePartnerMergeSuggestionInput>;

/** What the dialog "Đề xuất gộp" holds: the id of the partner picked, `''` before a pick. */
export type TPartnerMergeSuggestValues = z.input<
  ReturnType<typeof createPartnerMergeSuggestSchema>
>;

/**
 * The router navigation state of a compare page opened by "Tạo đề xuất" when the pair already had
 * a suggestion waiting (exception 1d): that suggestion opens instead of a new one.
 */
export const partnerMergeLandingStateSchema = z.object({
  mergeSuggestionNotice: z.literal('existing'),
});

export type TPartnerMergeLandingState = z.infer<typeof partnerMergeLandingStateSchema>;
