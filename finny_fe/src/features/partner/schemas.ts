import {
  changesPartnerIdentity,
  ECompanyRole,
  EFileRecordKind,
  EPartnerAliasSource,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  EPartnerDuplicateSignal,
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerIdentityField,
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerKind,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerRole,
  EPartnerRoleHold,
  EPartnerSearchMatchField,
  EPartnerSource,
  EPartnerStatus,
  EPartnerTaxCodeProblem,
  ERecordFileCategory,
  isMaskedPartnerNumber,
  isWalkInPartner,
  normalizeBankAccountNo,
  normalizeIdentityNo,
  normalizePartnerCode,
  normalizeSwiftCode,
  normalizeTaxCode,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
  PARTNER_CODE_CHANGE_REASON_MAX_LENGTH,
  PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CODE_PATTERN,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_CREDIT_LIMIT_PATTERN,
  PARTNER_EMAIL_MAX_LENGTH,
  PARTNER_FOREIGN_BANK_NAME_MAX_LENGTH,
  PARTNER_GROUP_CODE_MAX_LENGTH,
  PARTNER_GROUP_NAME_MAX_LENGTH,
  PARTNER_GROUPS_MAX,
  PARTNER_IDENTITY_NO_MAX_LENGTH,
  PARTNER_IDENTITY_NO_PATTERN,
  PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH,
  PARTNER_MERGE_REJECT_REASON_MAX_LENGTH,
  PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_NOTE_MAX_LENGTH,
  PARTNER_PAYABLE_ACCOUNT_PATTERN,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_RECEIVABLE_ACCOUNT_PATTERN,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  PARTNER_UPDATE_REASON_MAX_LENGTH,
  partnerTaxCodeProblem,
  RECORD_FILE_NOTE_MAX_LENGTH,
  SWIFT_CODE_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { uploadedFileSchema } from '@/features/stored-file';
import { codedRefSchema, paginatedSchema, userRefSchema } from '@/lib';

import { toBoxText } from './box-text';

import type {
  IBank,
  IConfirmPartnerMergeInput,
  ICreatePartnerBankAccountInput,
  ICreatePartnerCodeChangeInput,
  ICreatePartnerGroupInput,
  ICreatePartnerInput,
  ICreatePartnerMergeSuggestionInput,
  ICreatePartnerMergeSuggestionResult,
  IFileRecords,
  IPartner,
  IPartnerAlias,
  IPartnerAppliedSetting,
  IPartnerAttachment,
  IPartnerBankAccount,
  IPartnerCodeChange,
  IPartnerCodeChangePreview,
  IPartnerCodeChangeSummary,
  IPartnerCodeCheck,
  IPartnerCompanyBalance,
  IPartnerCompanySetting,
  IPartnerCompanySettingValues,
  IPartnerDuplicateSuggestion,
  IPartnerExportRow,
  IPartnerForeignBank,
  IPartnerGroup,
  IPartnerHistoryEntry,
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  IPartnerListItem,
  IPartnerMerge,
  IPartnerMergeSnapshot,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionSummary,
  IPartnerOldBalance,
  IPartnerProvenance,
  IPartnerRevealedNumbers,
  IPartnerRoleHold,
  IPartnerSearchMatch,
  IPartnerUsage,
  IPartnerWithSavedAlias,
  IRejectPartnerCodeChangeInput,
  IRejectPartnerMergeSuggestionInput,
  IResolvedPartnerImportRow,
  ISavedPartner,
  ISavedPartnerBankAccount,
  IUpdatePartnerBankAccountInput,
  IUploadedPartnerFile,
  TFileRecord,
  TPartnerImportCells,
  TUpdatePartnerCompanySettingInput,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
export const partnerSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  aliases: z.array(z.string()),
  kind: z.enum(EPartnerKind),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  isForeign: z.boolean(),
  taxCode: z.string().nullable(),
  identityNo: z.string().nullable(),
  otherIdentityNos: z.array(z.string()),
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

/** A backend deployed before the list answers without it: read as no suggestion made. */
const createdMergeSuggestionsSchema = z
  .array(z.object({ id: z.string(), other: codedRefSchema }))
  .default([]);

/** What a create or an edit answers (`ISavedPartner`). */
export const savedPartnerSchema = partnerSchema.extend({
  createdMergeSuggestions: createdMergeSuggestionsSchema,
}) satisfies z.ZodType<ISavedPartner>;

/**
 * What "Dùng đối tác này" answers (`IPartnerWithSavedAlias`). A backend deployed before the name
 * answers without it: read as nothing added, which the message then does not claim.
 */
export const partnerWithSavedAliasSchema = partnerSchema.extend({
  savedAlias: z.string().nullable().default(null),
}) satisfies z.ZodType<IPartnerWithSavedAlias>;

/** Whether a code is taken, asked before a partner is added with it. */
export const partnerCodeCheckSchema = z.object({
  code: z.string(),
  isTaken: z.boolean(),
}) satisfies z.ZodType<IPartnerCodeCheck>;

const partnerSearchMatchSchema = z.object({
  field: z.enum(EPartnerSearchMatchField),
  value: z.string(),
  bankName: z.string().nullable(),
}) satisfies z.ZodType<IPartnerSearchMatch>;

/** A row of `GET /partners`: the partner, and why a search found it (UC 4.1 bước 3, 3b, 3c). */
export const partnerListItemSchema = partnerSchema.extend({
  // The backend of the release before answers without it.
  searchMatches: z.array(partnerSearchMatchSchema).default([]),
}) satisfies z.ZodType<IPartnerListItem>;

export const partnerPageSchema = paginatedSchema(partnerListItemSchema);

/** `GET /internal-companies`: the active companies a partner can stand for (QT-06). */
export const internalCompanyListSchema = z.array(codedRefSchema);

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
  // The backend of the release before answers without it.
  foreignBank: z
    .object({ name: z.string(), swiftCode: z.string() })
    .nullable()
    .default(null) satisfies z.ZodType<IPartnerForeignBank | null>,
  accountNo: z.string(),
  accountHolder: z.string().nullable(),
  branch: z.string().nullable(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IPartnerBankAccount>;

export const partnerBankAccountListSchema = z.array(partnerBankAccountSchema);

/** What adding and changing an account answer. */
export const savedPartnerBankAccountSchema = partnerBankAccountSchema.extend({
  // The backend of the release before answers without it.
  hasPostedEntry: z.boolean().default(false),
}) satisfies z.ZodType<ISavedPartnerBankAccount>;

/** QT-36 b: a partner as the MISA template of customers and suppliers takes it. */
export const partnerExportRowSchema = z.object({
  code: z.string(),
  name: z.string(),
  kind: z.enum(EPartnerKind),
  taxCode: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  groups: z.array(codedRefSchema),
}) satisfies z.ZodType<IPartnerExportRow>;

export const partnerExportRowListSchema = z.array(partnerExportRowSchema);

/** QT-34 b: "Hiện", the numbers a person's partner shows masked, in full. */
export const partnerRevealedNumbersSchema = z.object({
  identityNo: z.string().nullable(),
  otherIdentityNos: z.array(z.string()),
  taxCode: z.string().nullable(),
  bankAccounts: z.array(z.object({ id: z.string(), accountNo: z.string() })),
}) satisfies z.ZodType<IPartnerRevealedNumbers>;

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

export const partnerDuplicateSuggestionSchema = z.object({
  partner: codedRefSchema.extend({
    taxCode: z.string().nullable(),
    address: z.string().nullable(),
    status: z.enum(EPartnerStatus),
    isInternal: z.boolean(),
  }),
  signals: z.array(z.enum(EPartnerDuplicateSignal)),
  matchedMerged: codedRefSchema.nullable(),
}) satisfies z.ZodType<IPartnerDuplicateSuggestion>;

export const partnerDuplicateSuggestionListSchema = z.array(partnerDuplicateSuggestionSchema);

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
  // A backend of the release before does not say it: there, a wrong account ends the row in error.
  accountNote: z
    .object({
      fault: z.enum(EPartnerImportAccountFault),
      column: z.enum(EPartnerImportColumn),
    })
    .nullable()
    .default(null),
  suggestions: z.array(partnerDuplicateSuggestionSchema),
}) satisfies z.ZodType<IPartnerImportRow>;

export const partnerImportRowPageSchema = paginatedSchema(partnerImportRowSchema);

export const partnerImportRowListSchema = z.array(partnerImportRowSchema);

/**
 * What the choice for a row answers. A backend of an earlier release does not say `savedAlias`, or
 * `savedOldCode`.
 */
export const resolvedPartnerImportRowSchema = partnerImportRowSchema.extend({
  savedAlias: z.string().nullable().default(null),
  savedOldCode: z.string().nullable().default(null),
  createdMergeSuggestions: createdMergeSuggestionsSchema,
}) satisfies z.ZodType<IResolvedPartnerImportRow>;

export const partnerImportPendingRowSchema = partnerImportRowSchema.extend({
  import: partnerImportSchema.pick({
    id: true,
    source: true,
    fileName: true,
    externalSystem: true,
    createdAt: true,
  }),
  // A backend of the release before does not say it; "Không phải, thêm đối tác mới" finds out.
  takenCode: z.string().nullable().default(null),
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
  isPartnerDeleted: z.boolean(),
  misaCompanies: z.array(codedRefSchema),
  viewer: z.object({
    canWithdraw: z.boolean(),
    decidableRole: partnerCodeChangeStepRoleSchema.nullable(),
    // A backend one release behind does not send it.
    isKeptOffCeoStep: z.boolean().default(false),
  }),
}) satisfies z.ZodType<IPartnerCodeChange>;

/** A partner's request waiting for approval: `null` when it has none. */
export const pendingPartnerCodeChangeSchema = partnerCodeChangeSchema.nullable();

export const partnerCodeChangeListSchema = z.array(partnerCodeChangeSchema);

/** "Yêu cầu đổi mã" of the partner page. */
export const partnerCodeChangeSummaryListSchema = z.array(
  partnerCodeChangeSchema.pick({
    id: true,
    oldCode: true,
    newCode: true,
    submittedBy: true,
    submittedAt: true,
    status: true,
  }),
) satisfies z.ZodType<IPartnerCodeChangeSummary[]>;

/** "Tên gọi khác" of the partner page. */
export const partnerAliasListSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    source: z.enum(EPartnerAliasSource),
    createdBy: userRefSchema,
    createdAt: z.string(),
  }),
) satisfies z.ZodType<IPartnerAlias[]>;

/** A record that holds a file: a partner, or an entry of a company whose books the user views. */
const fileRecordSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(EFileRecordKind.Partner),
    id: z.string(),
    code: z.string(),
    name: z.string(),
  }),
  z.object({
    kind: z.literal(EFileRecordKind.JournalEntry),
    id: z.string(),
    number: z.string().nullable(),
    postingDate: z.string(),
    companyName: z.string(),
  }),
]) satisfies z.ZodType<TFileRecord>;

/** A row of "Tệp đính kèm" of the partner page. */
export const partnerAttachmentSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  sizeBytes: z.number(),
  category: z.enum(ERecordFileCategory).nullable(),
  note: z.string().nullable(),
  uploadedBy: userRefSchema,
  uploadedAt: z.string(),
  recordCount: z.number(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IPartnerAttachment>;

export const partnerAttachmentListSchema = z.array(partnerAttachmentSchema);

/** "Đang gắn với N bản ghi", opened. */
export const fileRecordsSchema = z.object({
  records: z.array(fileRecordSchema),
  hiddenCount: z.number(),
}) satisfies z.ZodType<IFileRecords>;

/** The answer of the upload route of the partners, with the file of the same content kept already. */
export const uploadedPartnerFileSchema = uploadedFileSchema.extend({
  duplicateOf: z
    .object({
      storedFileId: z.string(),
      fileName: z.string(),
      uploadedAt: z.string(),
      records: z.array(fileRecordSchema),
    })
    .nullable(),
}) satisfies z.ZodType<IUploadedPartnerFile>;

/** "Nguồn tạo" and "Mã cũ" of the partner page. */
export const partnerProvenanceSchema = z.object({
  importedFrom: z.object({ id: z.string(), name: z.string(), createdAt: z.string() }).nullable(),
  oldCodes: z.array(
    z.object({
      code: z.string(),
      codeChangeId: z.string().nullable(),
      mergedPartner: codedRefSchema.nullable(),
    }),
  ),
}) satisfies z.ZodType<IPartnerProvenance>;

export const partnerUsageSchema = z.object({
  hasPostedEntry: z.boolean(),
}) satisfies z.ZodType<IPartnerUsage>;

/** The `details` of `PARTNER_ROLE_IN_USE` (UC 4.2 S3c). */
export const partnerRoleHoldsSchema = z.array(
  z.object({
    code: z.enum(EPartnerRoleHold),
    role: z.enum(EPartnerRole),
    companyName: z.string().nullable(),
    amount: z.number().nullable(),
  }),
) satisfies z.ZodType<IPartnerRoleHold[]>;

const partnerHistoryValueSchema = z.union([z.string(), z.boolean()]).nullable();

/** "Lịch sử thay đổi" of the partner page, one page of it. */
export const partnerHistoryPageSchema = paginatedSchema(
  z.object({
    id: z.string(),
    occurredAt: z.string(),
    actorName: z.string().nullable(),
    act: z.enum(EPartnerHistoryAct),
    subject: z.enum(EPartnerHistorySubject),
    subjectName: z.string().nullable(),
    companyName: z.string().nullable(),
    importName: z.string().nullable(),
    changes: z
      .array(
        z.object({
          field: z.enum(EPartnerHistoryField),
          before: partnerHistoryValueSchema,
          after: partnerHistoryValueSchema,
        }),
      )
      .nullable(),
  }) satisfies z.ZodType<IPartnerHistoryEntry>,
);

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
  // A backend one release behind does not send it.
  sharesInternalCompany: z.boolean().default(false),
  origin: z.enum(EPartnerMergeSuggestionOrigin),
  createdBy: userRefSchema.nullable(),
  createdAt: z.string(),
  status: z.enum(EPartnerMergeSuggestionStatus),
}) satisfies z.ZodType<IPartnerMergeSuggestionSummary>;

export const partnerMergeSuggestionPageSchema = paginatedSchema(
  partnerMergeSuggestionSummarySchema,
);

export const partnerCompanyBalanceListSchema = z.array(
  z.object({
    company: codedRefSchema.nullable(),
    // A backend one release behind does not send it.
    hasBalance: z.boolean().nullable().default(null),
    receivable: z.number().nullable(),
    payable: z.number().nullable(),
    unpostedVoucherCount: z.number().nullable(),
  }),
) satisfies z.ZodType<IPartnerCompanyBalance[]>;

const partnerMergeSideSchema = z.object({
  partner: partnerSchema,
  bankAccounts: z.array(partnerBankAccountSchema),
  balances: partnerCompanyBalanceListSchema,
  ifMerged: z.object({
    unpostedVouchers: z.array(z.object({ voucherType: z.string().nullable(), count: z.number() })),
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

/** "Lịch sử gộp" of the partner page (UC 4.3 step 6). */
export const partnerMergeListSchema = z.array(
  partnerMergeSuggestionSummarySchema
    .pick({ id: true, signals: true, sharesInternalCompany: true, origin: true })
    .extend({
      mergedAt: z.string(),
      merged: codedRefSchema,
      kept: codedRefSchema,
      confirmedBy: userRefSchema.nullable(),
      verificationNote: z.string().nullable(),
      movedVoucherCount: z.number(),
    }),
) satisfies z.ZodType<IPartnerMerge[]>;

/** "Xem bản chụp" of one of them. */
export const partnerMergeSnapshotSchema = z.object({
  partner: partnerSchema,
  bankAccounts: z.array(partnerBankAccountSchema),
  vouchers: z.array(
    z.object({
      id: z.string(),
      voucherType: z.string().nullable(),
      number: z.string().nullable(),
      postingDate: z.string(),
      amount: z.number(),
      companyName: z.string(),
    }),
  ),
  unlistedVoucherCount: z.number(),
}) satisfies z.ZodType<IPartnerMergeSnapshot>;

export const createPartnerMergeSuggestionResultSchema = z.object({
  suggestion: partnerMergeSuggestionSchema,
  isExisting: z.boolean(),
}) satisfies z.ZodType<ICreatePartnerMergeSuggestionResult>;

/** Messages of the partner form: i18n keys with their namespace, translated when they are shown. */
const TOO_LONG = 'partner:form.error.tooLong';

/** The box "Lý do", asked for in the same words wherever it stands (FIN-03 mục 6, MSG-CHUNG-14). */
const requiredReason = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1, { error: 'partner:reason.required' })
    .max(maxLength, { error: TOO_LONG });

/** A text box that may stay empty: blank means "none", which the backend stores as `null`. */
const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength, { error: TOO_LONG })
    .transform((value) => value || null);

const isNegative = (value: string): boolean => value.startsWith('-');

/** Messages that name the box they are about (MSG-CHUNG-22). */
interface ICreditDaysMessages {
  negative: string;
  /** Shown with `{ max: PARTNER_CREDIT_DAYS_MAX }`. */
  tooMany: string;
}

export const RECEIVABLE_DAYS: ICreditDaysMessages = {
  negative: 'partner:creditDays.error.receivableNegative',
  tooMany: 'partner:creditDays.error.receivableTooMany',
};

export const PAYABLE_DAYS: ICreditDaysMessages = {
  negative: 'partner:creditDays.error.payableNegative',
  tooMany: 'partner:creditDays.error.payableTooMany',
};

/** What is wrong with a number of days (UC 4.2 5d, UC 4.7 3c), `undefined` when nothing is. */
export const getCreditDaysMessage = (
  value: string,
  { negative, tooMany }: ICreditDaysMessages,
): string | undefined => {
  if (isNegative(value)) return negative;
  if (!/^\d*$/.test(value)) return 'partner:creditDays.error.notWhole';
  return Number(value) > PARTNER_CREDIT_DAYS_MAX ? tooMany : undefined;
};

/**
 * A box of credit days, of the partner (table 4.2, field 15) or of one company (Bảng 4.7): whole
 * days, typed as text. Anything but digits is refused, not read, so "7.5" or "1,5" never becomes 75
 * or 15 days. An empty box is `null`, no term of its own (QT-09); 0 is a term, payment on the day.
 */
const creditDays = (messages: ICreditDaysMessages) =>
  z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      const message = getCreditDaysMessage(value, messages);
      if (message) ctx.addIssue({ code: 'custom', message });
    })
    .transform((value) => (value === '' ? null : Number(value)));

/** A number typed over its mask that still holds some of its `*` (QT-34 a). */
const MASKED_NUMBER = 'partner:form.error.maskedNumber';

/** QT-04 problems of a tax code, as UC 4.2 names them: 5a and 5d. */
const TAX_CODE_MESSAGES: Record<EPartnerTaxCodeProblem, string> = {
  [EPartnerTaxCodeProblem.Required]: 'partner:form.error.taxCodeRequired',
  [EPartnerTaxCodeProblem.Invalid]: 'partner:form.error.taxCodeFormat',
};

/**
 * The numbers of an individual on "edit", as the API shows them (QT-34 a): a box left with its
 * mask is valid, and `toUpdatePartnerInput` leaves it out of the body, so the saved number stays.
 * `null` for a number that came in full or not at all, and for every number on "add".
 */
interface IPartnerFormMasks {
  taxCode: string | null;
  identityNo: string | null;
}

/** The boxes the books know a partner by, as the form holds them. */
interface IIdentityOfForm {
  name: string;
  kind: EPartnerKind;
  isForeign: boolean;
  taxCode: string;
}

type TSavedIdentity = Pick<IPartner, 'name' | 'kind' | 'isForeign' | 'taxCode'>;

/**
 * Whether the form changes what the books know the saved partner by (QT-26 a, b). A masked tax code
 * left as it came is the saved one, and so is a name whose line breaks the box could not show.
 */
export const changesSavedIdentity = (
  saved: TSavedIdentity,
  { name, kind, isForeign, taxCode }: IIdentityOfForm,
): boolean => {
  const typedName = name.trim();
  return changesPartnerIdentity(saved, {
    name: typedName === toBoxText(saved.name) ? saved.name : typedName,
    kind,
    isForeign,
    taxCode: normalizeTaxCode(taxCode) || null,
  });
};

/** What "edit" checks otherwise than "add": it reads the partner the form was filled from. */
interface IPartnerFormRules {
  masks: IPartnerFormMasks;
  /** The partner had no tax code: an organization in Vietnam goes on without one (QT-04 a). */
  mayLackTaxCode: boolean;
  /** "Khách lẻ": its tax code is not checked (QT-04 d). */
  isWalkIn: boolean;
  /** Whether the edit takes a reason ("Lý do", QT-26 a, b). */
  needsReason: (form: IIdentityOfForm) => boolean;
}

const NEW_PARTNER_RULES: IPartnerFormRules = {
  masks: { taxCode: null, identityNo: null },
  mayLackTaxCode: false,
  isWalkIn: false,
  needsReason: () => false,
};

/** The mask a saved number came with, `null` when it came in full or not at all. */
const toMask = (saved: string | null): string | null =>
  saved !== null && isMaskedPartnerNumber(saved) ? saved : null;

/**
 * What is wrong with the tax code, `undefined` when nothing is. A mask left as it came is not
 * sent, so the backend checks the number it holds against the kind and "Nước ngoài" sent.
 */
const getTaxCodeMessage = (
  { kind, isForeign, taxCode }: IIdentityOfForm,
  { masks, mayLackTaxCode, isWalkIn }: IPartnerFormRules,
): string | undefined => {
  if (isWalkIn || taxCode === masks.taxCode) return undefined;
  if (isMaskedPartnerNumber(taxCode)) return MASKED_NUMBER;
  const problem = partnerTaxCodeProblem({
    kind,
    isForeign,
    taxCode,
    mayBeMissing: mayLackTaxCode,
  });
  return problem ? TAX_CODE_MESSAGES[problem] : undefined;
};

/** What is wrong with "Số giấy tờ" (table 4.2, field 16), `undefined` when nothing is. */
const getIdentityNoMessage = (identityNo: string, mask: string | null): string | undefined => {
  if (identityNo === '' || identityNo === mask) return undefined;
  if (isMaskedPartnerNumber(identityNo)) return MASKED_NUMBER;
  if (identityNo.length > PARTNER_IDENTITY_NO_MAX_LENGTH) return TOO_LONG;
  return PARTNER_IDENTITY_NO_PATTERN.test(identityNo)
    ? undefined
    : 'partner:form.error.identityNoFormat';
};

/**
 * The partner form of design 4.2, shared by "add" and "edit". The code and the numbers leave in
 * their stored form, as the backend would turn them. `satisfies`: what the form produces must
 * stay a valid body for the backend, which refuses a key it does not know: the fields only the
 * form uses (`isInternal`, the saved company) do not leave it.
 */
const composePartnerFormSchema = (rules: IPartnerFormRules) =>
  z
    .object({
      // Empty: the backend gives the next DT code when it saves the partner (QT-02).
      code: z
        .string()
        .overwrite(normalizePartnerCode)
        .max(PARTNER_CODE_MAX_LENGTH, { error: 'partner:form.error.codeTooLong' })
        .refine((value) => value === '' || PARTNER_CODE_PATTERN.test(value), {
          error: 'partner:form.error.codeFormat',
        })
        .transform((value) => value || null),
      name: z
        .string()
        .trim()
        .min(1, { error: 'partner:form.error.nameRequired' })
        .max(PARTNER_NAME_MAX_LENGTH, { error: TOO_LONG }),
      shortName: optionalText(PARTNER_SHORT_NAME_MAX_LENGTH),
      kind: z.enum(EPartnerKind),
      isCustomer: z.boolean(),
      isSupplier: z.boolean(),
      isForeign: z.boolean(),
      taxCode: z
        .string()
        .overwrite(normalizeTaxCode)
        .max(PARTNER_TAX_CODE_MAX_LENGTH, { error: TOO_LONG }),
      // Checked with the kind below: the box of an organization is hidden and blocks nothing.
      identityNo: z.string().overwrite(normalizeIdentityNo),
      /** "Đối tác là pháp nhân khác trong nhóm": shows the company to pick. */
      isInternal: z.boolean(),
      internalCompanyId: z.string(),
      /** The company the partner came with: the picker keeps it after the company stops. */
      savedInternalCompany: codedRefSchema.nullable(),
      address: optionalText(PARTNER_ADDRESS_MAX_LENGTH),
      phone: optionalText(PARTNER_PHONE_MAX_LENGTH),
      email: z
        .string()
        .trim()
        .max(PARTNER_EMAIL_MAX_LENGTH, { error: TOO_LONG })
        .refine((value) => value === '' || z.email().safeParse(value).success, {
          error: 'common:validation.email',
        })
        .transform((value) => value || null),
      contactName: optionalText(PARTNER_CONTACT_NAME_MAX_LENGTH),
      receivableCreditDays: creditDays(RECEIVABLE_DAYS),
      payableCreditDays: creditDays(PAYABLE_DAYS),
      /** With their names: a group deleted since it was picked is still named, to be taken out. */
      groups: z
        .array(codedRefSchema)
        .max(PARTNER_GROUPS_MAX, { error: 'partner:form.error.tooManyGroups' }),
      note: optionalText(PARTNER_NOTE_MAX_LENGTH),
      /** "Lý do" of an edit (table 4.2, field 17): shown and required by the rules below. */
      reason: z.string().trim().max(PARTNER_UPDATE_REASON_MAX_LENGTH, { error: TOO_LONG }),
    })
    .superRefine((form, ctx) => {
      const addIssue = (path: keyof typeof form, message: string | undefined): void => {
        if (message) ctx.addIssue({ code: 'custom', path: [path], message });
      };
      // 5b: a partner is a customer, a supplier or both (QT-03).
      if (!form.isCustomer && !form.isSupplier) {
        addIssue('isCustomer', 'partner:form.error.roleRequired');
      }
      addIssue('taxCode', getTaxCodeMessage(form, rules));
      // The box shows for an individual only.
      if (form.kind === EPartnerKind.Individual) {
        addIssue('identityNo', getIdentityNoMessage(form.identityNo, rules.masks.identityNo));
      }
      // Table 4.2, field 10: shown and required when the partner is one of our companies.
      if (form.isInternal && !form.internalCompanyId) {
        addIssue('internalCompanyId', 'partner:form.error.internalCompanyRequired');
      }
      if (!form.reason && rules.needsReason(form)) {
        addIssue('reason', 'partner:reason.required');
      }
    })
    .transform(
      ({
        taxCode,
        identityNo,
        isInternal,
        internalCompanyId,
        savedInternalCompany,
        groups,
        reason,
        ...fields
      }) => ({
        ...fields,
        groupIds: groups.map(({ id }) => id),
        taxCode: taxCode || null,
        // Table 4.2, field 16: an organization keeps no ID number.
        identityNo: fields.kind === EPartnerKind.Individual ? identityNo || null : null,
        internalCompanyId: isInternal ? internalCompanyId : null,
        // Typed for a change taken back since, it is not sent.
        ...(rules.needsReason({ ...fields, taxCode }) ? { reason } : {}),
      }),
    ) satisfies z.ZodType<ICreatePartnerInput>;

export const partnerFormSchema = composePartnerFormSchema(NEW_PARTNER_RULES);

/**
 * The form of "edit": an individual's tax code and "Số giấy tờ" come masked (QT-34 a). Left as
 * they came they are valid, and `toUpdatePartnerInput` leaves them out of the body, so the saved
 * numbers stay; typed over, they must be whole numbers again. A tax code box that came empty may
 * stay empty (QT-04 a). `isInBooks`: an entry in the books names the partner, so some changes take
 * a reason (QT-26 a, b).
 */
export const editPartnerFormSchema = (
  saved: TSavedIdentity & Pick<IPartner, 'identityNo' | 'source'>,
  isInBooks: boolean,
) =>
  composePartnerFormSchema({
    masks: { taxCode: toMask(saved.taxCode), identityNo: toMask(saved.identityNo) },
    mayLackTaxCode: saved.taxCode === null,
    isWalkIn: isWalkInPartner(saved),
    needsReason: (form) => isInBooks && changesSavedIdentity(saved, form),
  });

/**
 * What the form holds while it is filled in: every box holds a string, empty or not, the credit
 * days included. The schema reads them when the form is checked.
 */
export type TPartnerFormValues = z.input<typeof partnerFormSchema>;

/**
 * What a valid form produces: the body of `POST /partners`. On "edit", `toUpdatePartnerInput` makes
 * the body of `PATCH /partners/:id` of it.
 */
export type TPartnerFormInput = z.output<typeof partnerFormSchema>;

/** The boxes of dialog "Thêm tài khoản" (table 4.5). */
const partnerBankAccountFields = z.object({
  bankId: z.string().min(1, { error: 'partner:bank.error.bankRequired' }),
  /** "Tên ngân hàng", "Mã SWIFT": there at "Ngân hàng nước ngoài" only (field 1a). */
  foreignBankName: z.string().trim().max(PARTNER_FOREIGN_BANK_NAME_MAX_LENGTH, { error: TOO_LONG }),
  swiftCode: z.string().overwrite(normalizeSwiftCode),
  accountNo: z
    .string()
    .overwrite(normalizeBankAccountNo)
    .min(1, { error: 'partner:bank.error.accountNoRequired' })
    .regex(PARTNER_BANK_ACCOUNT_NO_PATTERN, { error: 'partner:bank.error.accountNoFormat' }),
  accountHolder: z
    .string()
    .trim()
    .min(1, { error: 'partner:bank.error.accountHolderRequired' })
    .max(PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH, { error: TOO_LONG }),
  branch: optionalText(PARTNER_BANK_BRANCH_MAX_LENGTH),
  isDefault: z.boolean(),
});

/** What is wrong with "Mã SWIFT" (UC 4.5, 3e and 3f), `undefined` when nothing is. */
const getSwiftCodeMessage = (swiftCode: string): string | undefined => {
  if (!swiftCode) return 'partner:bank.error.swiftCodeRequired';
  return SWIFT_CODE_PATTERN.test(swiftCode) ? undefined : 'partner:bank.error.swiftCodeFormat';
};

/**
 * Dialog "Thêm tài khoản" of design 4.5. The number leaves in upper case, as the backend stores it;
 * a wrong one is neither cut nor put right (UC 4.5, 3c). The holder is required, as the design
 * marks it. A required field left empty is named in its message (UC 4.5, 3b), as the partner form
 * names its own. `foreignBankId`: the row "Ngân hàng nước ngoài" of the bank catalogue, once it is
 * read. An account there names its bank and the SWIFT code itself (QT-27.1 d); typed before another
 * bank was picked, the two stay behind.
 */
export const composePartnerBankAccountFormSchema = (foreignBankId?: string) =>
  partnerBankAccountFields
    .superRefine(({ bankId, foreignBankName, swiftCode }, ctx) => {
      if (bankId !== foreignBankId) return;
      const addIssue = (path: string, message: string | undefined): void => {
        if (message) ctx.addIssue({ code: 'custom', path: [path], message });
      };
      if (!foreignBankName) {
        addIssue('foreignBankName', 'partner:bank.error.foreignBankNameRequired');
      }
      addIssue('swiftCode', getSwiftCodeMessage(swiftCode));
    })
    .transform(({ foreignBankName, swiftCode, ...fields }) => ({
      ...fields,
      ...(fields.bankId === foreignBankId
        ? { foreignBank: { name: foreignBankName, swiftCode } }
        : {}),
    })) satisfies z.ZodType<ICreatePartnerBankAccountInput>;

type TPartnerBankAccountFormSchema = ReturnType<typeof composePartnerBankAccountFormSchema>;

export type TPartnerBankAccountFormValues = z.input<TPartnerBankAccountFormSchema>;
export type TPartnerBankAccountFormInput = z.output<TPartnerBankAccountFormSchema>;

/**
 * "Sửa tài khoản": the bank and the number do not change, so the form leaves them out. The holder
 * may not be cleared, even on an old account saved without one.
 */
export const partnerBankAccountEditFormSchema = partnerBankAccountFields.pick({
  accountHolder: true,
  branch: true,
  isDefault: true,
}) satisfies z.ZodType<IUpdatePartnerBankAccountInput>;

export type TPartnerBankAccountEditFormValues = z.input<typeof partnerBankAccountEditFormSchema>;
export type TPartnerBankAccountEditFormInput = z.output<typeof partnerBankAccountEditFormSchema>;

/**
 * The row of dialog "Nhóm đối tác" (QT-35 b). The code leaves in its stored form, so "vt" is VT;
 * the locked one of a saved group passes as it is.
 */
export const partnerGroupFormSchema = z.object({
  code: z
    .string()
    .overwrite(normalizePartnerCode)
    .min(1, { error: 'partner:group.error.codeRequired' })
    .max(PARTNER_GROUP_CODE_MAX_LENGTH, { error: 'partner:group.error.codeTooLong' })
    .regex(PARTNER_CODE_PATTERN, { error: 'partner:group.error.codeFormat' }),
  name: z
    .string()
    .trim()
    .min(1, { error: 'partner:group.error.nameRequired' })
    .max(PARTNER_GROUP_NAME_MAX_LENGTH, { error: 'partner:group.error.nameTooLong' }),
}) satisfies z.ZodType<ICreatePartnerGroupInput>;

export type TPartnerGroupFormValues = z.input<typeof partnerGroupFormSchema>;
export type TPartnerGroupFormInput = z.output<typeof partnerGroupFormSchema>;

/**
 * The send dialog of design 4.10 ("Đổi mã đối tác"), for a partner that carries `currentCode`.
 * The new code is checked as the code box of form 4.2 is.
 */
export const createPartnerCodeChangeFormSchema = (currentCode: string) =>
  z.object({
    newCode: z
      .string()
      .overwrite(normalizePartnerCode)
      .min(1, { error: 'partner:codeChange.dialog.error.codeRequired' })
      .max(PARTNER_CODE_MAX_LENGTH, { error: 'partner:codeChange.dialog.error.codeTooLong' })
      .regex(PARTNER_CODE_PATTERN, { error: 'partner:form.error.codeFormat' })
      .refine((value) => value !== currentCode, {
        error: 'partner:codeChange.dialog.error.sameCode',
      }),
    reason: requiredReason(PARTNER_CODE_CHANGE_REASON_MAX_LENGTH),
  }) satisfies z.ZodType<ICreatePartnerCodeChangeInput>;

type TPartnerCodeChangeFormSchema = ReturnType<typeof createPartnerCodeChangeFormSchema>;

export type TPartnerCodeChangeFormValues = z.input<TPartnerCodeChangeFormSchema>;

/** What a valid dialog produces: the body of `POST /partners/:id/code-changes`. */
export type TPartnerCodeChangeFormInput = z.output<TPartnerCodeChangeFormSchema>;

/**
 * "Từ chối" on the decision card of design 4.10: the reason is required then (UC 4.10 4a, 5a).
 * "Duyệt" sends nothing from the form.
 */
export const partnerCodeChangeRejectFormSchema = z.object({
  reason: requiredReason(PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH),
}) satisfies z.ZodType<Pick<IRejectPartnerCodeChangeInput, 'reason'>>;

export type TPartnerCodeChangeRejectFormValues = z.infer<typeof partnerCodeChangeRejectFormSchema>;

/** "Không phải một đối tượng" of design 4.9: the reason is required (exception 3a). */
export const partnerMergeRejectSchema = z.object({
  reason: requiredReason(PARTNER_MERGE_REJECT_REASON_MAX_LENGTH),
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
        .min(1, { error: 'partner:merge.suggest.partnerRequired' })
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
 * The router navigation state of a compare page opened by "Thêm đề xuất" when the pair already had
 * a suggestion waiting (exception 1d): that suggestion opens instead of a new one.
 */
export const partnerMergeLandingStateSchema = z.object({
  mergeSuggestionNotice: z.literal('existing'),
});

export type TPartnerMergeLandingState = z.infer<typeof partnerMergeLandingStateSchema>;

/**
 * The router navigation state of the page of a partner opened by the merge that kept it (UC 4.9
 * step 7): what the merge did, for the page to remind of MISA.
 */
export const partnerMergeDoneStateSchema = z.object({ mergeDone: partnerMergeDecisionSchema });

export type TPartnerMergeDoneState = z.infer<typeof partnerMergeDoneStateSchema>;

const partnerCompanySettingValuesSchema = z.object({
  receivableAccountCode: z.string().nullable(),
  payableAccountCode: z.string().nullable(),
  creditLimit: z.string().nullable(),
  receivableCreditDays: z.number().nullable(),
  payableCreditDays: z.number().nullable(),
}) satisfies z.ZodType<IPartnerCompanySettingValues>;

/** A row of "Thiết lập theo pháp nhân" (UC 4.3 step 2, UC 4.7). */
export const partnerCompanySettingSchema = z.object({
  company: codedRefSchema,
  // The backend of the release before answers without it.
  isCompanyActive: z.boolean().default(true),
  saved: partnerCompanySettingValuesSchema.nullable(),
  // The backend of the release before answers without it.
  updatedAt: z.string().nullable().default(null),
  applied: partnerCompanySettingValuesSchema.extend({
    receivableAccountCode: z.string(),
    payableAccountCode: z.string(),
  }) satisfies z.ZodType<IPartnerAppliedSetting>,
  canUpdate: z.boolean(),
}) satisfies z.ZodType<IPartnerCompanySetting>;

export const partnerCompanySettingListSchema = z.array(partnerCompanySettingSchema);

/** What the two boxes of accounts offer at a company (Bảng 4.7 fields 2 and 3). */
export const partnerSettingAccountListSchema = z.array(codedRefSchema);

/** The `details` of `PARTNER_OLD_BALANCE_LEFT` (UC 4.7 3d). */
export const partnerOldBalancesSchema = z.array(
  z.object({ code: z.enum(EPartnerRole), from: z.string(), to: z.string() }),
) satisfies z.ZodType<IPartnerOldBalance[]>;

const COMPANY_SETTING_ERROR = 'partner:companySetting.error';

/** A box of an account: empty takes the default, else `pattern` with the message of UC 4.7. */
const accountCodeField = (pattern: RegExp, error: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || pattern.test(value), { error })
    .transform((value) => value || null);

/**
 * The dialog "Sửa thiết lập theo pháp nhân" (UC 4.7, Bảng 4.7), its boxes as typed. Every box
 * empty brings the company back to the defaults.
 */
export const partnerCompanySettingFormSchema = z.object({
  receivableAccountCode: accountCodeField(
    PARTNER_RECEIVABLE_ACCOUNT_PATTERN,
    `${COMPANY_SETTING_ERROR}.receivableAccount`,
  ),
  payableAccountCode: accountCodeField(
    PARTNER_PAYABLE_ACCOUNT_PATTERN,
    `${COMPANY_SETTING_ERROR}.payableAccount`,
  ),
  creditLimit: z
    .string()
    .trim()
    // 3c, then 3e: one message tells one thing.
    .refine((value) => !isNegative(value), { error: `${COMPANY_SETTING_ERROR}.limitNegative` })
    .refine(
      (value) => isNegative(value) || value === '' || PARTNER_CREDIT_LIMIT_PATTERN.test(value),
      { error: `${COMPANY_SETTING_ERROR}.limitFormat` },
    )
    .transform((value) => value || null),
  receivableCreditDays: creditDays(RECEIVABLE_DAYS),
  payableCreditDays: creditDays(PAYABLE_DAYS),
}) satisfies z.ZodType<TUpdatePartnerCompanySettingInput>;

export type TPartnerCompanySettingFormValues = z.input<typeof partnerCompanySettingFormSchema>;

/**
 * The upload card of design 4.6: one file to read. Whether it is the template within the limits
 * is judged when it is read, as only reading tells.
 */
export const partnerImportUploadSchema = z.object({
  file: z
    .instanceof(File)
    .nullable()
    .pipe(z.instanceof(File, { error: 'partner:import.upload.problem.noFile' })),
});

/** What the upload card holds: nothing until a file is chosen. */
export type TPartnerImportUploadValues = z.input<typeof partnerImportUploadSchema>;

export type TPartnerImportUploadInput = z.output<typeof partnerImportUploadSchema>;

/** "Bỏ qua dòng này" (UC 4.6 step 6): the reason goes into the log, so it is required. */
export const partnerImportSkipSchema = z.object({
  reason: requiredReason(PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH),
});

export type TPartnerImportSkipValues = z.input<typeof partnerImportSkipSchema>;

/**
 * "Loại hồ sơ" and "Ghi chú" of a file, in "Thêm tệp" and in a row of "Tệp đính kèm" (FIN-21 UC-05).
 * Neither has to be filled in.
 */
export const partnerFileDescriptionFormSchema = z.object({
  category: z
    .union([z.literal(''), z.enum(ERecordFileCategory)])
    .transform((value) => value || null),
  note: optionalText(RECORD_FILE_NOTE_MAX_LENGTH),
});

export type TPartnerFileDescriptionFormValues = z.input<typeof partnerFileDescriptionFormSchema>;
export type TPartnerFileDescriptionInput = z.output<typeof partnerFileDescriptionFormSchema>;

/** "Thêm tệp": the files chosen, with what is said of each. */
export const addPartnerFilesFormSchema = z.object({
  files: z.array(partnerFileDescriptionFormSchema.extend({ file: z.instanceof(File) })),
});

export type TAddPartnerFilesFormValues = z.input<typeof addPartnerFilesFormSchema>;
export type TAddPartnerFilesInput = z.output<typeof addPartnerFilesFormSchema>;
