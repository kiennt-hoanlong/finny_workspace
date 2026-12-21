import { EApiErrorCode, ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';

import { getErrorTextKey, getFieldErrors, hasErrorCode, pickDrawnFieldErrors } from '@/lib';

import type {
  ICodedRef,
  ICompanyDetail,
  IRecordHistoryEntry,
  IUpdateCompanyInput,
  TRecordHistoryValue,
} from '@finny/shared';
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

type TCompanyFormField = keyof TCreateCompanyFormInput | keyof TEditCompanyFormInput;

const USER_LOCKED = { [EApiErrorCode.UserLocked]: 'form.error.userLocked' };

/**
 * The sentence under each field of "Thêm pháp nhân" and "Sửa pháp nhân" for a refusal of the
 * backend, as UC 4.6 words it (4a to 4d, S1b to S1d, S1f). Figma draws 4a, 4b, 4d, S1b and S1f;
 * the others take the same place and look.
 */
const COMPANY_FIELD_ERRORS = {
  code: {
    [EApiErrorCode.FieldRequired]: 'form.error.required',
    [EApiErrorCode.CompanyCodeTaken]: 'form.error.codeTaken',
  },
  name: { [EApiErrorCode.FieldRequired]: 'form.error.required' },
  taxCode: {
    [EApiErrorCode.CompanyTaxCodeInvalid]: 'form.error.taxCodeInvalid',
    [EApiErrorCode.CompanyTaxCodeTaken]: 'form.error.taxCodeTaken',
  },
  parentId: {
    [EApiErrorCode.CompanyParentRequired]: 'form.error.parentRequired',
    [EApiErrorCode.CompanyParentCycle]: 'form.error.parentCycle',
  },
  ownershipRatio: { [EApiErrorCode.OwnershipRatioInvalid]: 'form.error.ratioInvalid' },
  chiefAccountantId: {
    [EApiErrorCode.ChiefAccountantRoleMissing]: 'form.error.chiefAccountantRoleMissing',
    ...USER_LOCKED,
  },
  legalRepresentativeId: USER_LOCKED,
  isDualRoleAllowed: {
    [EApiErrorCode.DualRoleEvidenceInvalid]: 'form.error.evidenceMissing',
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
 * 4a, and the refusal's `mentions` (a person, a company code) fill the rest.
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
  return t(message, { field: label, name: mentions.join(', ') });
};

/**
 * What to say above the fields of a company dialog for a refusal that is not about one field: an
 * edit saved by someone else in between, a missing permission, a failure. `undefined` when every
 * refused field has its sentence.
 */
export const getCompanySaveErrorKey = (error: unknown): string | undefined => {
  if (!error) return undefined;
  if (hasErrorCode(error, EApiErrorCode.FieldsRejected)) {
    return pickDrawnFieldErrors(error, COMPANY_FIELD_ERRORS).length > 0
      ? undefined
      : 'common:error.unexpected';
  }
  if (hasErrorCode(error, EApiErrorCode.CompanyChanged)) return 'common:error.changedSinceRead';
  return `common:${getErrorTextKey(error)}`;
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

/** What a history line did, as a key of the `company` namespace (Figma 823:12096). */
export const getCompanyHistoryChangeKey = ({ change, field }: IRecordHistoryEntry): string =>
  change === ERecordHistoryChange.Updated && field
    ? `history.field.${field}`
    : `history.change.${change}`;

/**
 * A value of a history line as the tab writes it: a ratio as `92,00%`, yes or no in words, and an
 * empty value of a change as "(chưa có)". A new company has nothing before.
 */
export const formatCompanyHistoryValue = (
  { change, field }: IRecordHistoryEntry,
  value: TRecordHistoryValue,
  t: TFunction<'company'>,
): string => {
  if (typeof value === 'boolean') return value ? t('yes') : t('no');
  if (value === null) return change === ERecordHistoryChange.Updated ? t('history.unset') : '';
  return field === ERecordHistoryField.OwnershipRatio
    ? t('detail.percent', { ratio: formatOwnershipRatio(value) })
    : value;
};

/** Whether the viewer may change anything on the company now, as the backend says. */
export const canActOnCompany = ({ actions }: ICompanyDetail): boolean =>
  actions.canEdit || actions.canDeactivate || actions.canReactivate || actions.canUploadEvidence;
