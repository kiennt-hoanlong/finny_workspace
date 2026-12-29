import { EApiErrorCode } from '@finny/shared';

import { getLostFile } from '@/features/stored-file';
import {
  getErrorTextKey,
  getFieldErrors,
  hasErrorCode,
  isSaveLost,
  pickDrawnFieldErrors,
} from '@/lib';
import { formatIsoAsVnDate } from '@mindra-ui';

import type { ICodedRef, ICompanyDetail, IUpdateCompanyInput } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TDrawnFieldErrors } from '@/lib';

import type {
  TCreateCompanyFormInput,
  TCreateCompanyFormValues,
  TEditCompanyFormInput,
  TEditCompanyFormValues,
} from './schemas';

/** A ratio of the API (`92.00`) as the screen writes it: `92,00`. */
export const formatOwnershipRatio = (ratio: string): string => ratio.replace('.', ',');

/** Periods of the API (`2027-07`) as a sentence lists them: `07/2027, 08/2027`. */
export const formatPeriods = (periods: readonly string[]): string =>
  periods.map((period) => period.split('-').reverse().join('/')).join(', ');

/** A company in a list or a select: `HL · Hoàn Long`. */
export const formatCompanyRef = ({ code, name }: ICodedRef): string => `${code} · ${name}`;

export const EMPTY_CREATE_COMPANY_FORM: TCreateCompanyFormValues = {
  code: '',
  name: '',
  shortName: '',
  taxCode: '',
  address: '',
  parentId: '',
  ownershipRatio: '',
  legalRepresentativeId: '',
  isDualRoleAllowed: false,
  evidenceFile: null,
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
  evidenceFile: null,
});

export const toUpdateCompanyInput = (
  input: Omit<TEditCompanyFormInput, 'evidenceFile'>,
  { updatedAt }: ICompanyDetail,
): IUpdateCompanyInput => ({ ...input, updatedAt });

type TCompanyFormField = keyof TCreateCompanyFormInput | keyof TEditCompanyFormInput;

const PERSON_REFUSED = {
  [EApiErrorCode.UserLocked]: 'form.error.userLocked',
  [EApiErrorCode.PersonHasResignation]: 'form.error.personLeaving',
};

/**
 * The sentence under each field of "Thêm pháp nhân" and "Sửa pháp nhân" for a refusal of the
 * backend, as UC 4.6 words it (4a to 4d, S1b to S1d, QT-43.7 b). Figma draws 4a, 4b, 4d and S1b;
 * the others take the same place and look.
 */
const COMPANY_FIELD_ERRORS = {
  code: {
    [EApiErrorCode.FieldRequired]: 'form.error.required',
    [EApiErrorCode.CompanyCodeTaken]: 'form.error.codeTaken',
    [EApiErrorCode.CompanyCodeInvalid]: 'form.error.codeInvalid',
  },
  name: { [EApiErrorCode.FieldRequired]: 'form.error.required' },
  taxCode: {
    [EApiErrorCode.CompanyTaxCodeInvalid]: 'form.error.taxCodeInvalid',
    [EApiErrorCode.CompanyTaxCodeTaken]: 'form.error.taxCodeTaken',
  },
  address: { [EApiErrorCode.CompanyAddressTooLong]: 'form.error.addressTooLong' },
  parentId: {
    [EApiErrorCode.CompanyParentRequired]: 'form.error.parentRequired',
    [EApiErrorCode.CompanyParentCycle]: 'form.error.parentCycle',
  },
  ownershipRatio: {
    [EApiErrorCode.OwnershipRatioInvalid]: 'form.error.ratioInvalid',
    [EApiErrorCode.OwnershipRatioTooLow]: 'form.error.ratioTooLow',
  },
  chiefAccountantId: {
    [EApiErrorCode.ChiefAccountantRoleMissing]: 'form.error.chiefAccountantRoleMissing',
    ...PERSON_REFUSED,
  },
  legalRepresentativeId: PERSON_REFUSED,
  isDualRoleAllowed: {
    [EApiErrorCode.DualRoleHoldersRemain]: 'form.error.dualRoleHoldersRemain',
    // FIN-02 QT-80 d: one entry per cash source kept by an accountant, each with its name.
    [EApiErrorCode.DualRoleCustodianNotCashier]: 'form.error.dualRoleCustodianNotCashier',
  },
} satisfies TDrawnFieldErrors<TCompanyFormField>;

export const CREATE_COMPANY_DRAWN_ERRORS: TDrawnFieldErrors<keyof TCreateCompanyFormInput> =
  COMPANY_FIELD_ERRORS;

export const EDIT_COMPANY_DRAWN_ERRORS: TDrawnFieldErrors<keyof TEditCompanyFormInput> =
  COMPANY_FIELD_ERRORS;

/**
 * The sentence under `field`: `message` is the key set on the form, `label` names the field in
 * 4a, and the refusal's `mentions` (a person, a company code) fill the rest. Someone who is leaving
 * is named with their last working day and the company.
 */
export const composeCompanyFieldErrorText = (
  t: TFunction<'company'>,
  {
    message,
    error,
    field,
    label,
  }: {
    message: string | undefined;
    error: unknown;
    field: string;
    label: string;
  },
): string | undefined => {
  if (!message) return undefined;
  const mentions = getFieldErrors(error)
    .filter((entry) => entry.field === field)
    .flatMap((entry) => entry.mentions);
  const [person, day = '', company] = mentions;
  return t(message, {
    field: label,
    name: mentions.join(', '),
    person,
    date: formatIsoAsVnDate(day),
    company,
  });
};

/** What S1f says of an evidence file the backend refused. */
const EVIDENCE_ERROR_KEYS: [EApiErrorCode, string][] = [
  [EApiErrorCode.UploadFileTooLarge, 'form.error.evidenceTooLarge'],
  // The box has a sentence of its own for a type not taken, in place of MSG-CHUNG-28.
  [EApiErrorCode.UploadFileTypeNotAllowed, 'form.error.evidenceInvalid'],
  [EApiErrorCode.DualRoleEvidenceInvalid, 'form.error.evidenceInvalid'],
  [EApiErrorCode.UploadFileInvalid, 'form.error.evidenceUnreadable'],
  [EApiErrorCode.UploadFileNotStored, 'form.error.evidenceNotStored'],
];

/** The sentence under the evidence file for a refusal about it, by its upload or by the save. */
export const getEvidenceErrorKey = (error: unknown): string | undefined =>
  EVIDENCE_ERROR_KEYS.find(
    ([code]) =>
      hasErrorCode(error, code) || getFieldErrors(error).some((entry) => entry.code === code),
  )?.[1];

/**
 * What to say above the fields of a company dialog for a refusal that is not about one field: an
 * edit saved by someone else in between, a missing permission, a failure. `undefined` when every
 * refused field, the evidence file among them, has its sentence.
 */
export const getCompanySaveErrorKey = (error: unknown): string | undefined => {
  if (!error || getEvidenceErrorKey(error) || getLostFile(error)) return undefined;
  if (hasErrorCode(error, EApiErrorCode.FieldsRejected)) {
    return pickDrawnFieldErrors(error, COMPANY_FIELD_ERRORS).length > 0
      ? undefined
      : 'common:error.unexpected';
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyChanged)) return 'common:error.changedSinceRead';
  return isSaveLost(error) ? 'common:error.notSaved' : `common:${getErrorTextKey(error)}`;
};

/** A refused deactivation (N1a, N1c) or reactivation (N3a, N3b), as UC 4.6 words it. */
const STATUS_REFUSAL_KEYS: [EApiErrorCode, string][] = [
  [EApiErrorCode.CompanyIsWorkingCompany, 'company:toast.isWorkingCompany'],
  [EApiErrorCode.CompanyHasActiveSubsidiaries, 'company:toast.hasActiveSubsidiaries'],
  [EApiErrorCode.CompanyParentInactive, 'company:toast.parentInactive'],
  [EApiErrorCode.CompanyHasNoActiveAdministrator, 'company:toast.noActiveAdministrator'],
  [EApiErrorCode.CompanyChanged, 'common:error.changedSinceRead'],
];

/** The key (with its namespace) of the red toast for a refused change of status. */
export const getCompanyStatusRefusalKey = (error: unknown): string =>
  STATUS_REFUSAL_KEYS.find(([code]) => hasErrorCode(error, code))?.[1] ??
  `common:${getErrorTextKey(error)}`;

/** Whether the viewer may change anything on the company now, as the backend says. */
export const canActOnCompany = ({ actions }: ICompanyDetail): boolean =>
  actions.canEdit || actions.canDeactivate || actions.canReactivate || actions.canUploadEvidence;
