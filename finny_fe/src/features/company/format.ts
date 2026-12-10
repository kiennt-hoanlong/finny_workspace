import { EApiErrorCode } from '@finny/shared';

import { formatVnNumber } from '@mindra-ui';

import type { ICodedRef, ICompanyDetail, IUpdateCompanyInput } from '@finny/shared';

import type { TDrawnFieldErrors } from '@/lib';

import type {
  TCreateCompanyFormInput,
  TCreateCompanyFormValues,
  TEditCompanyFormInput,
  TEditCompanyFormValues,
} from './schemas';

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * BYTES_PER_KB;

/** A ratio of the API (`92.00`) as the screen writes it: `92,00`. */
export const formatOwnershipRatio = (ratio: string): string => ratio.replace('.', ',');

/** A company in a list or a select: `HL · Hoàn Long`. */
export const formatCompanyRef = ({ code, name }: ICodedRef): string => `${code} · ${name}`;

/** The size of a file as the edit dialog writes it: `312 KB`, `1,5 MB`. */
export const formatFileSize = (bytes: number): string =>
  bytes < BYTES_PER_MB
    ? `${formatVnNumber(Math.max(1, Math.round(bytes / BYTES_PER_KB)), 0)} KB`
    : `${formatVnNumber(bytes / BYTES_PER_MB, 1)} MB`;

/**
 * The type of a file, from the extension of its name (`PDF`): the API does not carry the type
 * yet (plan step 19).
 */
export const getFileTypeLabel = (fileName: string): string => {
  const dot = fileName.lastIndexOf('.');
  return dot === -1 ? '' : fileName.slice(dot + 1).toUpperCase();
};

export const EMPTY_CREATE_COMPANY_FORM: TCreateCompanyFormValues = {
  code: '',
  name: '',
  shortName: '',
  taxCode: '',
  parentId: '',
  ownershipRatio: '',
  isDualRoleAllowed: false,
};

export const toEditCompanyFormValues = (company: ICompanyDetail): TEditCompanyFormValues => ({
  name: company.name,
  shortName: company.shortName ?? '',
  taxCode: company.taxCode ?? '',
  address: company.address ?? '',
  parentId: company.parent?.id ?? '',
  ownershipRatio: company.ownershipRatio ? formatOwnershipRatio(company.ownershipRatio) : '',
  chiefAccountantId: company.chiefAccountant?.id ?? '',
  legalRepresentativeId: company.legalRepresentative?.id ?? '',
  isDualRoleAllowed: company.isDualRoleAllowed,
});

export const toUpdateCompanyInput = (
  input: TEditCompanyFormInput,
  { updatedAt }: ICompanyDetail,
): IUpdateCompanyInput => ({ ...input, updatedAt });

/**
 * The sentences "Thêm pháp nhân" draws under a field (Figma 739:96454): 4a, 4b for the code, 4d
 * and S1f. Every other refusal has no sentence yet (plan B1).
 */
export const CREATE_COMPANY_DRAWN_ERRORS: TDrawnFieldErrors<keyof TCreateCompanyFormInput> = {
  code: {
    [EApiErrorCode.FieldRequired]: 'form.error.required',
    [EApiErrorCode.CompanyCodeTaken]: 'form.error.codeTaken',
  },
  name: { [EApiErrorCode.FieldRequired]: 'form.error.required' },
  taxCode: { [EApiErrorCode.CompanyTaxCodeInvalid]: 'form.error.taxCodeInvalid' },
  isDualRoleAllowed: { [EApiErrorCode.DualRoleEvidenceInvalid]: 'form.error.evidenceMissing' },
};

/** The one sentence "Sửa pháp nhân" draws (Figma 736:265657): S1b. */
export const EDIT_COMPANY_DRAWN_ERRORS: TDrawnFieldErrors<keyof TEditCompanyFormInput> = {
  chiefAccountantId: {
    [EApiErrorCode.ChiefAccountantRoleMissing]: 'form.error.chiefAccountantRoleMissing',
  },
};
