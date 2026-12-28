import { EApiErrorCode } from '@finny/shared';

import { getWriteErrorText, isApiError, pickMentionValues } from '@/lib';

import type { TFunction } from 'i18next';

interface ICurrencyErrorTextContext {
  t: TFunction<'currency'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/** The refusals of UC 4.13 and issue #19, #25, with what each quotes in the order of `mentions`. */
const CURRENCY_MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.CurrencyCodeTaken]: ['code'],
  [EApiErrorCode.CurrencyBaseOnlyVnd]: [],
  [EApiErrorCode.CurrencyBaseFlagLocked]: [],
  [EApiErrorCode.CurrencyBaseCannotDeactivate]: [],
  [EApiErrorCode.CurrencyBaseCannotDelete]: [],
  [EApiErrorCode.CurrencyUsedByActiveCashSource]: ['code', 'source'],
  [EApiErrorCode.CurrencyUsedByPendingCashSource]: ['code', 'source'],
  [EApiErrorCode.CurrencyInUse]: [],
  [EApiErrorCode.CurrencyCodeLocked]: [],
  [EApiErrorCode.CurrencyDecimalsLocked]: ['code'],
  [EApiErrorCode.CurrencyStatusChanged]: [],
};

/** The sentence of a failed request on the currencies, word for word as UC 4.13 writes it. */
export const getCurrencyErrorText = (
  error: unknown,
  { t, tAccount, tCommon, companyName, isAdministrator }: ICurrencyErrorTextContext,
): string => {
  if (!isApiError(error)) return getWriteErrorText(error, tCommon);
  const mentions = CURRENCY_MENTIONS[error.code];
  if (mentions) return t(`error.${error.code}`, pickMentionValues(error, mentions));
  if (error.code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (error.code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return getWriteErrorText(error, tCommon);
};
