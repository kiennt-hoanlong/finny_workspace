import { EApiErrorCode, EPartnerStatus } from '@finny/shared';

import { hasErrorCode } from '@/lib';

import { getPartnerErrorText } from './partner-error-text';

import type { IPartnerBankAccount, IPartnerRevealedNumbers } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TPartnerCommand } from './partner-error-text';
import type { TDefaultAccountLock } from './types';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/**
 * The bank of an account by the name people use: "Vietcombank", or at "Ngân hàng nước ngoài" the
 * bank typed in, such as "Deutsche Bank" (QT-27.1 d).
 */
export const getBankAccountBankName = (account: IPartnerBankAccount): string =>
  account.foreignBank === null ? account.bank.shortName : account.foreignBank.name;

/** How a row, a menu and the merge page name an account: "Vietcombank · 0011004567890". */
export const formatBankAccount = (account: IPartnerBankAccount): string =>
  `${getBankAccountBankName(account)} · ${account.accountNo}`;

/**
 * An account as its row shows it: with its number in full while "Hiện" shows the numbers of a person
 * (QT-34 b). Only the row: a dialog opened from it has the masked number again (QT-34 c).
 */
export const revealBankAccount = (
  account: IPartnerBankAccount,
  revealed: IPartnerRevealedNumbers | null,
): IPartnerBankAccount => {
  const full = revealed?.bankAccounts.find(({ id }) => id === account.id);
  return full ? { ...account, accountNo: full.accountNo } : account;
};

/**
 * The account that takes the default flag once `account`, the default, is deleted or made inactive:
 * the active account added first (QT-07 c). `accounts` is the list as the API gives it, the default
 * first and then the others in the order they were added, which is the backend's order too.
 * `undefined` when no other account is active: the partner is left without a default (QT-07 d).
 */
export const getNextDefaultBankAccount = (
  accounts: IPartnerBankAccount[],
  account: IPartnerBankAccount,
): IPartnerBankAccount | undefined =>
  accounts.find((other) => other.id !== account.id && other.isActive);

/**
 * QT-07 e: a partner may have accounts and no default one, once none is in use or when they came
 * with a merge. The account added or used again then becomes the default by itself.
 */
export const hasDefaultBankAccount = (accounts: IPartnerBankAccount[]): boolean =>
  accounts.some(({ isDefault }) => isDefault);

/** Why an account added to these is the default whatever "Mặc định" says, if it is. */
export const getAddedAccountLock = (
  accounts: IPartnerBankAccount[],
): TDefaultAccountLock | undefined => {
  if (accounts.length === 0) return 'first';
  return hasDefaultBankAccount(accounts) ? undefined : 'noDefault';
};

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

/**
 * Why a change to an account failed: the rule of the account itself first, then what became of the
 * account or of its partner meanwhile.
 */
export const getBankAccountErrorText = (
  error: unknown,
  command: TPartnerCommand,
  t: TTranslate,
  tCommon: TFunction<'common'>,
): string =>
  hasErrorCode(error, EApiErrorCode.PartnerBankAccountInactive)
    ? t('bank.error.inactive')
    : getPartnerErrorText(error, command, t, tCommon);

/**
 * The digits of its number that name an account in a question, as a control notice names it:
 * "Vietcombank, số cuối 7890" (QT-32 c). A person's number comes masked to the same last 4
 * (QT-34 a), so their account is named the same way and shows nothing more.
 */
const BANK_ACCOUNT_ENDING_DIGITS = 4;

/**
 * An account as a question names it, its bank and the last digits of its number: `{{bank}}` and
 * `{{digits}}` of "Xóa tài khoản Vietcombank, số cuối 7890?" (UC 4.5, step 6). A row, a menu and
 * the merge page show the whole number instead: `formatBankAccount`.
 */
export const getBankAccountEnding = (account: IPartnerBankAccount) => ({
  bank: getBankAccountBankName(account),
  digits: account.accountNo.slice(-BANK_ACCOUNT_ENDING_DIGITS),
});
