import {
  COMPANY_CODE_PATTERN,
  COMPANY_CURRENCY,
  COMPANY_TAX_CODE_PATTERN,
  EAccountingRegime,
  ECompanyStatus,
  isParentOwnershipRatio,
  isValidOwnershipRatio,
} from '@finny/shared';
import { z } from 'zod';

import { codedRefSchema, paginatedSchema } from '@/lib';

import type {
  ICompanyCreateOptions,
  ICompanyDeactivationPreview,
  ICompanyDetail,
  ICompanyEditOptions,
  ICompanyListActions,
  ICompanyListItem,
  ICreateCompanyInput,
  IPersonOption,
  IUpdateCompanyInput,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const personRefSchema = z.object({ id: z.string(), name: z.string() });

export const companyListItemSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  taxCode: z.string().nullable(),
  parent: codedRefSchema.nullable(),
  ownershipRatio: z.string().nullable(),
  isDualRoleAllowed: z.boolean(),
  dualRoleHolderCount: z.number(),
  isEvidenceMissing: z.boolean(),
  status: z.enum(ECompanyStatus),
}) satisfies z.ZodType<ICompanyListItem>;

export const companyPageSchema = paginatedSchema(companyListItemSchema);

export const companyListActionsSchema = z.object({
  canCreate: z.boolean(),
}) satisfies z.ZodType<ICompanyListActions>;

export const companyDetailSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  taxCode: z.string().nullable(),
  address: z.string().nullable(),
  isRoot: z.boolean(),
  parent: codedRefSchema.nullable(),
  ownershipRatio: z.string().nullable(),
  currency: z.literal(COMPANY_CURRENCY),
  accountingRegime: z.enum(EAccountingRegime),
  chiefAccountant: personRefSchema.nullable(),
  legalRepresentative: personRefSchema.nullable(),
  isDualRoleAllowed: z.boolean(),
  dualRoleHolderCount: z.number(),
  status: z.enum(ECompanyStatus),
  evidences: z.array(
    z.object({
      id: z.string(),
      fileName: z.string(),
      sizeBytes: z.number(),
      uploadedAt: z.string(),
      uploadedByName: z.string(),
      isCurrent: z.boolean(),
    }),
  ),
  updatedAt: z.string(),
  actions: z.object({
    canEdit: z.boolean(),
    canUploadEvidence: z.boolean(),
    canDeactivate: z.boolean(),
    canReactivate: z.boolean(),
  }),
}) satisfies z.ZodType<ICompanyDetail>;

const personOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  isLocked: z.boolean(),
}) satisfies z.ZodType<IPersonOption>;

export const companyCreateOptionsSchema = z.object({
  parentCompanies: z.array(codedRefSchema),
  legalRepresentatives: z.array(personOptionSchema),
}) satisfies z.ZodType<ICompanyCreateOptions>;

export const companyEditOptionsSchema = z.object({
  parentCompanies: z.array(codedRefSchema),
  chiefAccountants: z.array(personOptionSchema),
  legalRepresentatives: z.array(personOptionSchema),
}) satisfies z.ZodType<ICompanyEditOptions>;

export const companyDeactivationPreviewSchema = z.object({
  openSessionCount: z.number(),
  // A backend of the release before does not answer them.
  openPeriods: z.array(z.string()).default([]),
}) satisfies z.ZodType<ICompanyDeactivationPreview>;

/** Messages of the company form: keys of the `company` namespace (FIN-01 UC 4.6). */
const REQUIRED = 'form.error.required';
const CODE_INVALID = 'form.error.codeInvalid';
const TAX_CODE_INVALID = 'form.error.taxCodeInvalid';
const PARENT_REQUIRED = 'form.error.parentRequired';
const RATIO_INVALID = 'form.error.ratioInvalid';
const RATIO_TOO_LOW = 'form.error.ratioTooLow';

/** An optional box: empty is `null`, as the API stores it. */
const optionalText = z
  .string()
  .trim()
  .transform((value) => value || null);

/** A select has no `null`: nothing chosen is `''`. */
const optionalId = z.string().transform((value) => value || null);

/** The new evidence file: not required, a company without one shows "Thiếu tệp" (S1f). */
const evidenceFile = z.instanceof(File).nullable();

/** 4c: every company but the root has a parent. */
const requiredParentId = optionalId.refine((value) => value !== null, { error: PARENT_REQUIRED });

/** What is wrong with a ratio as typed (4c); `stored`, kept as it is, is not checked again. */
const getRatioError = (typed: string, stored: string | null): string | undefined => {
  // A pasted "92.5" is a wrong ratio: the decimal mark is a comma.
  const ratio = typed.replace(',', '.');
  if (typed === '' || (stored !== null && Number(ratio) === Number(stored))) return undefined;
  if (typed.includes('.') || !isValidOwnershipRatio(ratio)) return RATIO_INVALID;
  return isParentOwnershipRatio(ratio) ? undefined : RATIO_TOO_LOW;
};

/** The user types a decimal comma (QT-15 e); the API takes a dot. */
const composeOwnershipRatio = (stored: string | null) =>
  z
    .string()
    .trim()
    .superRefine((typed, context) => {
      const message = getRatioError(typed, stored);
      if (message) context.addIssue({ code: 'custom', message });
    })
    .transform((typed) => typed.replace(',', '.') || null);

/**
 * "Thêm pháp nhân" (Figma 822:11754): the fields of Bảng 4.6 but the chief accountant, who is
 * chosen later (nobody holds that role at a company not yet created), and only the checks whose
 * sentence needs no answer of the backend (4a to 4d).
 */
export const createCompanyFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, { error: REQUIRED })
    .refine((value) => value === '' || COMPANY_CODE_PATTERN.test(value), { error: CODE_INVALID }),
  name: z.string().trim().min(1, { error: REQUIRED }),
  shortName: optionalText,
  taxCode: optionalText.refine((value) => value === null || COMPANY_TAX_CODE_PATTERN.test(value), {
    error: TAX_CODE_INVALID,
  }),
  address: optionalText,
  parentId: requiredParentId,
  ownershipRatio: composeOwnershipRatio(null),
  legalRepresentativeId: optionalId,
  isDualRoleAllowed: z.boolean(),
  evidenceFile,
}) satisfies z.ZodType<ICreateCompanyInput>;

/** The fields of the company in the edit form whose value, kept as it is, is not checked again. */
export type TStoredCompanyFields = Pick<ICompanyDetail, 'isRoot' | 'ownershipRatio' | 'taxCode'>;

/**
 * "Sửa pháp nhân" (Figma 736:265657), over the company as it was `stored` when the form opened.
 * One "Lưu" names every wrong box at once, so whatever needs no database is checked here (4a, 4c,
 * 4d).
 */
export const composeEditCompanyFormSchema = (stored: TStoredCompanyFields) =>
  z.object({
    name: z.string().trim().min(1, { error: REQUIRED }),
    shortName: optionalText,
    taxCode: optionalText.refine(
      (value) => value === null || value === stored.taxCode || COMPANY_TAX_CODE_PATTERN.test(value),
      { error: TAX_CODE_INVALID },
    ),
    address: optionalText,
    parentId: stored.isRoot ? optionalId : requiredParentId,
    ownershipRatio: composeOwnershipRatio(stored.ownershipRatio),
    chiefAccountantId: optionalId,
    legalRepresentativeId: optionalId,
    isDualRoleAllowed: z.boolean(),
    evidenceFile,
  }) satisfies z.ZodType<Omit<IUpdateCompanyInput, 'updatedAt'>>;

export type TCreateCompanyFormValues = z.input<typeof createCompanyFormSchema>;
export type TCreateCompanyFormInput = z.output<typeof createCompanyFormSchema>;
type TEditCompanyFormSchema = ReturnType<typeof composeEditCompanyFormSchema>;
export type TEditCompanyFormValues = z.input<TEditCompanyFormSchema>;
export type TEditCompanyFormInput = z.output<TEditCompanyFormSchema>;
