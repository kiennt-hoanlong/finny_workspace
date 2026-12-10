import { EApiErrorCode, EPartnerStatus } from '@finny/shared';

import { getErrorTextKey, hasErrorCode } from '@/lib';

import type { IPartnerBankAccount } from '@finny/shared';
import type { TFunction } from 'i18next';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/** How a row, a menu and a question name an account: "Vietcombank · 0011004567890". */
export const formatBankAccount = (account: IPartnerBankAccount): string =>
  `${account.bank.name} · ${account.accountNo}`;

/** An account is in use or not, as a partner is: its badge has the same words and colours. */
export const getBankAccountStatus = (account: IPartnerBankAccount): EPartnerStatus =>
  account.isActive ? EPartnerStatus.Active : EPartnerStatus.Inactive;

/**
 * Second line of an account on a phone (design 4.5): its holder, its branch and whether it is
 * the default, leaving out what the account does not have.
 */
export const formatBankAccountDetails = (account: IPartnerBankAccount, t: TTranslate): string =>
  [
    account.accountHolder ?? '',
    account.branch ?? '',
    account.isDefault ? t('bank.defaultMark') : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** Why a change to an account failed: the partner's own rules first, then the common words. */
export const getBankAccountErrorText = (error: unknown, t: TTranslate): string => {
  if (hasErrorCode(error, EApiErrorCode.PartnerMerged)) return t('bank.error.merged');
  if (hasErrorCode(error, EApiErrorCode.PartnerBankAccountInactive)) {
    return t('bank.error.inactive');
  }
  // Deleted elsewhere: trying again cannot help, so the common "try again" does not fit.
  if (hasErrorCode(error, EApiErrorCode.NotFound)) return t('bank.error.notFound');
  return t(getErrorTextKey(error), { ns: 'common' });
};
