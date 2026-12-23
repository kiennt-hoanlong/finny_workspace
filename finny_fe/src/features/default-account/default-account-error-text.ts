import { EApiErrorCode } from '@finny/shared';

import { getErrorTextKey, isApiError, isConnectionLost } from '@/lib';

import type { TFunction } from 'i18next';

import type { IDefaultAccountFormValues } from './schemas';

export interface IDefaultAccountErrorTextContext {
  t: TFunction<'defaultAccount'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/** Where the form shows a refusal: next to its field. */
export type TDefaultAccountErrorField = keyof Pick<
  IDefaultAccountFormValues,
  'voucherTypeId' | 'lineRole' | 'side' | 'accountId'
>;

const REQUIRED_FIELDS: readonly string[] = ['lineRole', 'side', 'accountId'];

const isRequiredField = (field: string | undefined): field is TDefaultAccountErrorField =>
  field !== undefined && REQUIRED_FIELDS.includes(field);

/** The field a refusal of "Lưu" belongs to; `null` for one shown above the buttons. */
export const getDefaultAccountErrorField = (error: unknown): TDefaultAccountErrorField | null => {
  if (!isApiError(error)) return null;
  switch (error.code) {
    case EApiErrorCode.DefaultAccountFieldRequired: {
      const [field] = error.mentions;
      return isRequiredField(field) ? field : null;
    }
    case EApiErrorCode.DefaultAccountAccountNotAllowed:
      return 'accountId';
    case EApiErrorCode.DefaultAccountVoucherTypeNotActive:
      return 'voucherTypeId';
    default:
      return null;
  }
};

const describeOwnRefusal = (
  { code, mentions }: { code: string; mentions: string[] },
  t: TFunction<'defaultAccount'>,
): string | null => {
  const [first = ''] = mentions;
  switch (code) {
    case EApiErrorCode.DefaultAccountTaken:
      return t(`error.${code}`);
    case EApiErrorCode.DefaultAccountFieldRequired:
      return isRequiredField(first) ? t(`error.required.${first}`) : null;
    case EApiErrorCode.DefaultAccountAccountNotAllowed:
    case EApiErrorCode.DefaultAccountVoucherTypeNotActive:
      return t(`error.${code}`, { code: first });
    case EApiErrorCode.DefaultAccountStatusChanged:
      return t(`error.statusChanged.${first}`, { defaultValue: t('error.statusChangedAny') });
    default:
      return null;
  }
};

/** The sentence of a failed request on the default accounts, word for word as UC 4.12 writes it. */
export const getDefaultAccountErrorText = (
  error: unknown,
  { t, tAccount, tCommon, companyName, isAdministrator }: IDefaultAccountErrorTextContext,
): string => {
  if (isConnectionLost(error)) return t('error.connectionLost');
  if (!isApiError(error)) return tCommon(getErrorTextKey(error));
  const own = describeOwnRefusal(error, t);
  if (own !== null) return own;
  // 2.3 dòng 9: the form was opened at another company than the one now worked in.
  if (error.code === EApiErrorCode.WorkingCompanyChanged) return t('error.workingCompanyChanged');
  if (error.code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (error.code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return tCommon(getErrorTextKey(error));
};
