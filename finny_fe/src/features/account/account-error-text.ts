import { EApiErrorCode } from '@finny/shared';

import { getErrorTextKey, isApiError } from '@/lib';

import type { TFunction } from 'i18next';

interface IAccountErrorTextContext {
  t: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/** What each refusal quotes, in the order of `mentions`. */
const MENTION_NAMES: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.AccountCodeOwnedByCompany]: ['code', 'company'],
  [EApiErrorCode.AccountCodePrefixMismatch]: ['parent'],
  [EApiErrorCode.AccountSharedUnderOwn]: ['parent', 'company'],
  [EApiErrorCode.AccountPolicyChangeDenied]: ['company'],
  [EApiErrorCode.AccountParentNotActive]: ['parent'],
};

const ACCOUNT_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.AccountCodeTaken,
  EApiErrorCode.AccountCodeOwnedByCompany,
  EApiErrorCode.AccountParentRequired,
  EApiErrorCode.AccountCodePrefixMismatch,
  EApiErrorCode.AccountSharedUnderOwn,
  EApiErrorCode.AccountParentInactive,
  EApiErrorCode.AccountControlLooserThanParent,
  EApiErrorCode.AccountPolicyChangeDenied,
  EApiErrorCode.AccountHasActiveChildren,
  EApiErrorCode.AccountParentNotActive,
  EApiErrorCode.AccountStatusChanged,
  EApiErrorCode.AccountInUse,
  EApiErrorCode.AccountExportEmpty,
]);

/** The sentence of a failed request on the chart, word for word as UC 4.1 and 4.2 write it. */
export const getAccountErrorText = (
  error: unknown,
  { t, tCommon, companyName, isAdministrator }: IAccountErrorTextContext,
): string => {
  if (!isApiError(error)) return tCommon(getErrorTextKey(error));
  if (ACCOUNT_CODES.has(error.code)) {
    const names = MENTION_NAMES[error.code] ?? [];
    const values = Object.fromEntries(names.map((name, index) => [name, error.mentions[index]]));
    return t(`error.${error.code}`, values);
  }
  if (error.code === EApiErrorCode.CompanyInactive) {
    return t('error.companyInactive', { company: companyName });
  }
  if (error.code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? t('error.administrator') : t('error.forbidden');
  }
  return tCommon(getErrorTextKey(error));
};
