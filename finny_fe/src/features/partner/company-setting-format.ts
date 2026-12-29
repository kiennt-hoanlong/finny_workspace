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

/** Bảng 4.7 field 4: the credit limit takes at most 2 decimals (`PARTNER_CREDIT_LIMIT_PATTERN`). */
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

/** A row's company, "Hoàn Long · mặc định" while it saved nothing of its own (UC 4.7 step 1). */
export const formatCompanySettingCompany = (
  { company, saved }: IPartnerCompanySetting,
  t: TTranslate,
): string => (saved ? company.name : [company.name, t('companySetting.defaultMark')].join(' · '));

/** A credit limit in the vi-VN form: "500.000.000", and "1.234,50" when it has decimals. */
const formatCreditLimit = (amount: string): string => {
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
 * Why "Lưu" of the dialog failed, for the partner's `code` and the row's `company`. A 409
 * COMPANY_INACTIVE names the row's company, which stopped meanwhile; as a 403 it is the working
 * company, which the common words cover.
 */
export const getCompanySettingErrorText = (
  error: unknown,
  { code, company }: { code: string; company: string },
  t: TTranslate,
): string => {
  if (hasErrorCode(error, EApiErrorCode.CompanyInactive) && error.status === CONFLICT) {
    return t('company.inactiveNotice', { ns: 'common', company });
  }
  const record = t('record.companySetting', { code, company });
  return getPartnerErrorText(error, { record, command: 'save' }, t);
};
