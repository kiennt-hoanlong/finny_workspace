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
  EPartnerTaxCodeProblem,
  normalizeBankAccountNo,
  normalizeIdentityNo,
  normalizePartnerCode,
  normalizeTaxCode,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CODE_PATTERN,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_CREDIT_LIMIT_PATTERN,
  PARTNER_IDENTITY_NO_MAX_LENGTH,
  PARTNER_IDENTITY_NO_PATTERN,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_PAYABLE_ACCOUNT_PATTERN,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_RECEIVABLE_ACCOUNT_PATTERN,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  partnerTaxCodeProblem,
} from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  IBank,
  ICodedRef,
  ICreatePartnerBankAccountInput,
  ICreatePartnerInput,
  ICreatePartnerMergeSuggestionResult,
  IPartner,
  IPartnerAppliedSetting,
  IPartnerBankAccount,
  IPartnerCodeChange,
  IPartnerCodeChangePreview,
  IPartnerCompanySetting,
  IPartnerCompanySettingValues,
  IPartnerDuplicateSuggestion,
  IPartnerExportRow,
  IPartnerGroup,
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionSummary,
  IPartnerRevealedNumbers,
  IUpdatePartnerBankAccountInput,
  IUserRef,
  TPartnerImportCells,
  TUpdatePartnerCompanySettingInput,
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

export const partnerPageSchema = paginatedSchema(partnerSchema);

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
  accountNo: z.string(),
  accountHolder: z.string().nullable(),
  branch: z.string().nullable(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IPartnerBankAccount>;

export const partnerBankAccountListSchema = z.array(partnerBankAccountSchema);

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
  isPartnerDeleted: z.boolean(),
  misaCompanies: z.array(codedRefSchema),
  viewer: z.object({
    canWithdraw: z.boolean(),
    decidableRole: partnerCodeChangeStepRoleSchema.nullable(),
  }),
}) satisfies z.ZodType<IPartnerCodeChange>;

/** A partner's request waiting for approval: `null` when it has none. */
export const pendingPartnerCodeChangeSchema = partnerCodeChangeSchema.nullable();

export const partnerCodeChangeListSchema = z.array(partnerCodeChangeSchema);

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

/** A number typed over its mask that still holds some of its `*` (QT-34 a). */
const MASKED_NUMBER = 'partner:form.error.maskedNumber';

/** What QT-34 a puts in place of all but the last 4 characters of an individual's numbers. */
const MASK_CHARACTER = '*';

/** QT-04 problems of a tax code, as UC 4.2 names them: 5a and 5d. */
const TAX_CODE_MESSAGES: Record<EPartnerTaxCodeProblem, string> = {
  [EPartnerTaxCodeProblem.Required]: 'partner:form.error.taxCodeRequired',
  [EPartnerTaxCodeProblem.Invalid]: 'partner:form.error.taxCodeFormat',
};

interface ITaxCodeOfForm {
  kind: EPartnerKind;
  isForeign: boolean;
  taxCode: string;
  maskedTaxCode: string | null;
}

/**
 * What is wrong with the tax code, `undefined` when nothing is. A mask left as it came is not
 * sent, so the backend checks the number it holds, the kind and "Nước ngoài" sent with it.
 */
const getTaxCodeMessage = ({
  kind,
  isForeign,
  taxCode,
  maskedTaxCode,
}: ITaxCodeOfForm): string | undefined => {
  if (taxCode === maskedTaxCode) return undefined;
  if (taxCode.includes(MASK_CHARACTER)) return MASKED_NUMBER;
  const problem = partnerTaxCodeProblem({ kind, isForeign, taxCode });
  return problem ? TAX_CODE_MESSAGES[problem] : undefined;
};

/** What is wrong with "Số giấy tờ" (table 4.2, field 16), `undefined` when nothing is. */
const getIdentityNoMessage = (
  identityNo: string,
  maskedIdentityNo: string | null,
): string | undefined => {
  if (identityNo === '' || identityNo === maskedIdentityNo) return undefined;
  if (identityNo.includes(MASK_CHARACTER)) return MASKED_NUMBER;
  if (identityNo.length > PARTNER_IDENTITY_NO_MAX_LENGTH) return TOO_LONG;
  return PARTNER_IDENTITY_NO_PATTERN.test(identityNo)
    ? undefined
    : 'partner:form.error.identityNoFormat';
};

/**
 * A number box as the request takes it: left out while it holds the mask the partner came with,
 * so the backend keeps the full number; `null` when it is empty.
 */
const toNumberInput = (value: string, mask: string | null): string | null | undefined =>
  value === mask ? undefined : value || null;

/**
 * The partner form of design 4.2, shared by "add" and "edit". The code and the numbers leave in
 * their stored form, as the backend would turn them. `satisfies`: what the form produces must
 * stay a valid body for the backend, which refuses a key it does not know: the fields only the
 * form uses (`isInternal`, the masks, the saved company) do not leave it.
 *
 * Editing an individual, the tax code and "Số giấy tờ" come masked (QT-34 a): the form keeps
 * the masks to tell a number left as it came from one typed over it.
 */
export const partnerFormSchema = z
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
    /** The tax code as the partner came, masked; `null` when it came in full. */
    maskedTaxCode: z.string().nullable(),
    // Checked with the kind below: the box of an organization is hidden and blocks nothing.
    identityNo: z.string().overwrite(normalizeIdentityNo),
    /** "Số giấy tờ" as the partner came, masked; `null` when it came in full. */
    maskedIdentityNo: z.string().nullable(),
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
      .refine((value) => value === '' || z.email().safeParse(value).success, {
        error: 'common:validation.email',
      })
      .transform((value) => value || null),
    contactName: optionalText(PARTNER_CONTACT_NAME_MAX_LENGTH),
    receivableCreditDays: creditDays,
    payableCreditDays: creditDays,
  })
  .superRefine((form, ctx) => {
    const addIssue = (path: keyof typeof form, message: string | undefined): void => {
      if (message) ctx.addIssue({ code: 'custom', path: [path], message });
    };
    // 5b: a partner is a customer, a supplier or both (QT-03).
    if (!form.isCustomer && !form.isSupplier) {
      addIssue('isCustomer', 'partner:form.error.roleRequired');
    }
    addIssue('taxCode', getTaxCodeMessage(form));
    // The box shows for an individual only.
    if (form.kind === EPartnerKind.Individual) {
      addIssue('identityNo', getIdentityNoMessage(form.identityNo, form.maskedIdentityNo));
    }
    // Table 4.2, field 10: shown and required when the partner is one of our companies.
    if (form.isInternal && !form.internalCompanyId) {
      addIssue('internalCompanyId', 'partner:form.error.internalCompanyRequired');
    }
  })
  .transform(
    ({
      taxCode,
      maskedTaxCode,
      identityNo,
      maskedIdentityNo,
      isInternal,
      internalCompanyId,
      savedInternalCompany,
      ...fields
    }) => ({
      ...fields,
      taxCode: toNumberInput(taxCode, maskedTaxCode),
      // Table 4.2, field 16: an organization keeps no ID number.
      identityNo:
        fields.kind === EPartnerKind.Individual
          ? toNumberInput(identityNo, maskedIdentityNo)
          : null,
      internalCompanyId: isInternal ? internalCompanyId : null,
    }),
  ) satisfies z.ZodType<ICreatePartnerInput>;

/**
 * What the form holds while it is filled in: every box holds a string, empty or not, the credit
 * days included. The schema reads them when the form is checked.
 */
export type TPartnerFormValues = z.input<typeof partnerFormSchema>;

/**
 * What a valid form produces: the body of `POST /partners`. A number left masked is `undefined`:
 * it is not sent.
 */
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
  saved: partnerCompanySettingValuesSchema.nullable(),
  applied: partnerCompanySettingValuesSchema.extend({
    receivableAccountCode: z.string(),
    payableAccountCode: z.string(),
  }) satisfies z.ZodType<IPartnerAppliedSetting>,
  canUpdate: z.boolean(),
}) satisfies z.ZodType<IPartnerCompanySetting>;

export const partnerCompanySettingListSchema = z.array(partnerCompanySettingSchema);

const COMPANY_SETTING_ERROR = 'partner:companySetting.error';

/** A box of an account: empty takes the default, else `pattern` with the message of UC 4.7. */
const accountCodeField = (pattern: RegExp, error: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || pattern.test(value), { error })
    .transform((value) => value || null);

/** UC 4.7 3c names a negative number; another wrong text gets the format of the field. */
const notNegative = (value: string): boolean => !value.startsWith('-');

const creditDaysField = z
  .string()
  .trim()
  .refine(notNegative, { error: `${COMPANY_SETTING_ERROR}.negative` })
  .refine(
    (value) =>
      !notNegative(value) ||
      value === '' ||
      (/^\d+$/.test(value) && Number(value) <= PARTNER_CREDIT_DAYS_MAX),
    { error: `${COMPANY_SETTING_ERROR}.daysFormat` },
  )
  .transform((value) => (value === '' ? null : Number(value)));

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
    .refine(notNegative, { error: `${COMPANY_SETTING_ERROR}.negative` })
    .refine(
      (value) => !notNegative(value) || value === '' || PARTNER_CREDIT_LIMIT_PATTERN.test(value),
      { error: `${COMPANY_SETTING_ERROR}.amountFormat` },
    )
    .transform((value) => value || null),
  receivableCreditDays: creditDaysField,
  payableCreditDays: creditDaysField,
}) satisfies z.ZodType<TUpdatePartnerCompanySettingInput>;

export type TPartnerCompanySettingFormValues = z.input<typeof partnerCompanySettingFormSchema>;
