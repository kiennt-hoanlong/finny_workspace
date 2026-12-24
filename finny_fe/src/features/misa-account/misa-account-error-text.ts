import { EApiErrorCode } from '@finny/shared';

import {
  formatVnMomentText,
  getErrorTextKey,
  getFieldErrors,
  isApiError,
  isConnectionLost,
} from '@/lib';

import type { TFunction } from 'i18next';

export interface IMisaAccountErrorTextContext {
  t: TFunction<'misaAccount'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/**
 * What goes under "Tài khoản Finny" (3a, 3b), or `null` for a failure that is not about it.
 * `chosenCode` is the account on screen: the backend does not name one the company does not see.
 */
export const getFinnyAccountErrorText = (
  error: unknown,
  chosenCode: string,
  t: TFunction<'misaAccount'>,
): string | null => {
  const [refused] = getFieldErrors(error);
  if (refused?.code === EApiErrorCode.MisaAccountFinnyRequired) {
    return t(`error.${refused.code}`, { code: refused.mentions[0] });
  }
  if (refused?.code !== EApiErrorCode.MisaAccountFinnyUnusable) return null;
  const [code = chosenCode, substitute] = refused.mentions;
  return substitute === undefined
    ? t(`error.${refused.code}`, { code })
    : t(`error.${refused.code}_SUBSTITUTE`, { code, substitute });
};

/** MSG-CHUNG-02: who changed the row and when; their role only when they hold just one. */
const describeChange = (
  mentions: readonly string[],
  { t, tCommon }: IMisaAccountErrorTextContext,
): string => {
  const [code = '', name = '', role = '', time = ''] = mentions;
  if (!name || !time) return tCommon('error.changedSinceRead');
  return t(`error.MISA_ACCOUNT_CHANGED${role ? '' : '_NO_ROLE'}`, {
    code,
    name,
    role: tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  });
};

/** The sentence of a failed request on the lookup, word for word as UC 4.6 writes it. */
export const getMisaAccountErrorText = (
  error: unknown,
  context: IMisaAccountErrorTextContext,
): string => {
  const { t, tAccount, tCommon, companyName, isAdministrator } = context;
  if (isConnectionLost(error)) return t('error.connectionLost');
  if (!isApiError(error)) return tCommon(getErrorTextKey(error));
  const { code, mentions } = error;
  switch (code) {
    case EApiErrorCode.MisaAccountChanged:
      return describeChange(mentions, context);
    case EApiErrorCode.MisaAccountChangedByYou: {
      const [row = '', time = ''] = mentions;
      return t(`error.${code}`, { code: row, time: formatVnMomentText(time) });
    }
    case EApiErrorCode.MisaAccountLocked:
    case EApiErrorCode.MisaAccountExportEmpty:
      return t(`error.${code}`);
    // 2.3 dòng 9: the form was opened at another company than the one now worked in.
    case EApiErrorCode.WorkingCompanyChanged:
      return t('error.workingCompanyChanged');
    case EApiErrorCode.CompanyInactive:
      return tAccount('error.companyInactive', { company: companyName });
    case EApiErrorCode.PermissionDenied:
      return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
    default:
      return tCommon(getErrorTextKey(error));
  }
};
