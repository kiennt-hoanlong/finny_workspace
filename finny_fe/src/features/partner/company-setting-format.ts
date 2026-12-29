import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { getPartnerErrorText } from './partner-error-text';

import type {
  IPartnerAppliedSetting,
  IPartnerCompanySetting,
  IPartnerCompanySettingValues,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TPartnerCompanySettingFormValues } from './schemas';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/**
 * The decimals a credit limit may show. One saved now is whole đồng (UC 4.7 3e), but one saved
 * before v0.4.0 may have decimals, and the box takes them as typed for "Lưu" to refuse: dropped in
 * silence, "1.000,5" would read as 10.005.
 */
export const CREDIT_LIMIT_FRACTION_DIGITS = 2;

/** The status of a refusal that names the row's own company: it stopped (UC 4.7 precondition). */
const CONFLICT = 409;

/** A value a company sets for a partner, shown in a column of design 4.7. */
export interface IPartnerCompanySettingColumn {
  field: keyof IPartnerCompanySettingValues;
  /** Key of the column's title in the `partner` namespace. */
  labelKey: string;
  /** An amount or a number of days, which reads right-aligned. */
  isNumber: boolean;
}

/** The columns of a row after its company, in the order of design 4.7 and Bảng 4.7. */
export const PARTNER_COMPANY_SETTING_COLUMNS: readonly IPartnerCompanySettingColumn[] = [
  {
    field: 'receivableAccountCode',
    labelKey: 'companySetting.column.receivableAccount',
    isNumber: false,
  },
  {
    field: 'payableAccountCode',
    labelKey: 'companySetting.column.payableAccount',
    isNumber: false,
  },
  { field: 'creditLimit', labelKey: 'companySetting.column.creditLimit', isNumber: true },
  {
    field: 'receivableCreditDays',
    labelKey: 'companySetting.column.receivableCreditDays',
    isNumber: true,
  },
  {
    field: 'payableCreditDays',
    labelKey: 'companySetting.column.payableCreditDays',
    isNumber: true,
  },
];

/**
 * A row's company: "Hoàn Long · mặc định" while it saved nothing of its own, and
 * "Mindra (ngừng hoạt động)" once it stopped (UC 4.7 step 1).
 */
export const formatCompanySettingCompany = (
  { company, isCompanyActive, saved }: IPartnerCompanySetting,
  t: TTranslate,
): string => {
  const name = isCompanyActive
    ? company.name
    : t('companySetting.inactiveCompany', { company: company.name });
  return saved ? name : [name, t('companySetting.defaultMark')].join(' · ');
};

/** A credit limit in the vi-VN form: "500.000.000", and "1.234,50" when it has decimals. */
export const formatCreditLimit = (amount: string): string => {
  const value = Number(amount);
  return formatVnNumber(value, Number.isInteger(value) ? 0 : CREDIT_LIMIT_FRACTION_DIGITS);
};

/** A value that applies to the partner at a company, as a cell shows it: "—" where none does. */
export const formatCompanySettingValue = (
  applied: IPartnerAppliedSetting,
  field: keyof IPartnerCompanySettingValues,
  t: TTranslate,
): string => {
  if (field === 'creditLimit') {
    return applied.creditLimit === null
      ? t('companySetting.none')
      : formatCreditLimit(applied.creditLimit);
  }
  return applied[field]?.toString() ?? t('companySetting.none');
};

/**
 * What the dialog "Sửa thiết lập theo pháp nhân" starts from: what the company saved, and an
 * empty box for a value it did not save, which takes the default, as the placeholder says.
 */
export const toPartnerCompanySettingFormValues = (
  saved: IPartnerCompanySettingValues | null,
): TPartnerCompanySettingFormValues => ({
  receivableAccountCode: saved?.receivableAccountCode ?? '',
  payableAccountCode: saved?.payableAccountCode ?? '',
  creditLimit: saved?.creditLimit ?? '',
  // A term of 0 days shows as 0: only a term the company did not set is an empty box.
  receivableCreditDays: saved?.receivableCreditDays?.toString() ?? '',
  payableCreditDays: saved?.payableCreditDays?.toString() ?? '',
});

/**
 * Why "Lưu" of the dialog failed. A 409 COMPANY_INACTIVE is about `company`, the row's own, which
 * stopped meanwhile; as a 403 it is the working company, which the common words cover.
 */
export const getCompanySettingErrorText = (
  error: unknown,
  company: string,
  t: TTranslate,
  tCommon: TFunction<'common'>,
): string =>
  hasErrorCode(error, EApiErrorCode.CompanyInactive) && error.status === CONFLICT
    ? tCommon('company.inactiveNotice', { company })
    : getPartnerErrorText(error, 'save', t, tCommon);
