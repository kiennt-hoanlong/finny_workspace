import {
  COMPANY_CURRENCY,
  COMPANY_TAX_CODE_PATTERN,
  EAccountingRegime,
  ECompanyStatus,
} from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  ICodedRef,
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
const codedRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
}) satisfies z.ZodType<ICodedRef>;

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
}) satisfies z.ZodType<ICompanyDeactivationPreview>;

/** Messages of the company form: keys of the `company` namespace (FIN-01 UC 4.6). */
const REQUIRED = 'form.error.required';
const TAX_CODE_INVALID = 'form.error.taxCodeInvalid';
const EVIDENCE_MISSING = 'form.error.evidenceMissing';

/** An optional box: empty is `null`, as the API stores it. */
const optionalText = z
  .string()
  .trim()
  .transform((value) => value || null);

/** A select has no `null`: nothing chosen is `''`. */
const optionalId = z.string().transform((value) => value || null);

/** The user types a decimal comma (QT-15 e); the API takes a dot. The backend checks the rest. */
const ownershipRatio = z
  .string()
  .trim()
  .transform((value) => value.replace(',', '.') || null);

/**
 * "Thêm pháp nhân" (Figma 822:11754): the fields of Bảng 4.6 but the chief accountant, who is
 * chosen later (nobody holds that role at a company not yet created), and only the checks whose
 * sentence the dialog draws (4a, 4d, S1f). Until an evidence file can be sent (TASK-1148), a
 * company marked "Được kiêm nhiệm" has none, so the mark is always refused with S1f, as the
 * backend refuses it.
 */
export const createCompanyFormSchema = z.object({
  code: z.string().trim().min(1, { error: REQUIRED }),
  name: z.string().trim().min(1, { error: REQUIRED }),
  shortName: optionalText,
  taxCode: optionalText.refine((value) => value === null || COMPANY_TAX_CODE_PATTERN.test(value), {
    error: TAX_CODE_INVALID,
  }),
  address: optionalText,
  parentId: optionalId,
  ownershipRatio,
  legalRepresentativeId: optionalId,
  isDualRoleAllowed: z.boolean().refine((isMarked) => !isMarked, { error: EVIDENCE_MISSING }),
}) satisfies z.ZodType<ICreateCompanyInput>;

/**
 * "Sửa pháp nhân" (Figma 736:265657). The dialog draws no sentence for a box left empty or
 * written wrong: the backend answers those, and the dialog stays as it is (plan B1).
 */
export const editCompanyFormSchema = z.object({
  name: z.string().trim(),
  shortName: optionalText,
  taxCode: optionalText,
  address: optionalText,
  parentId: optionalId,
  ownershipRatio,
  chiefAccountantId: optionalId,
  legalRepresentativeId: optionalId,
  isDualRoleAllowed: z.boolean(),
}) satisfies z.ZodType<Omit<IUpdateCompanyInput, 'updatedAt'>>;

export type TCreateCompanyFormValues = z.input<typeof createCompanyFormSchema>;
export type TCreateCompanyFormInput = z.output<typeof createCompanyFormSchema>;
export type TEditCompanyFormValues = z.input<typeof editCompanyFormSchema>;
export type TEditCompanyFormInput = z.output<typeof editCompanyFormSchema>;
