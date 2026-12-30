import { EApiErrorCode, EPartnerStatus } from '@finny/shared';

import { hasErrorCode, isUndoneWrite } from '@/lib';

import { getPartnerErrorText } from './partner-error-text';

import type {
  IPartnerBankAccount,
  IPartnerRevealedNumbers,
  IUpdatePartnerBankAccountInput,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TPartnerCommand } from './partner-error-text';
import type {
  IPartnerBankAccountRowActions,
  TDefaultAccountLock,
  TDefaultAccountMove,
  TPartnerBankAccountLink,
} from './types';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/**
 * The bank of an account by the name people use: "Vietcombank", or at "Ngân hàng nước ngoài" the
 * bank typed in, such as "Deutsche Bank" (QT-27.1 d).
 */
export const getBankAccountBankName = (account: IPartnerBankAccount): string =>
  account.foreignBank === null ? account.bank.shortName : account.foreignBank.name;

/**
 * The bank in the table of accounts and in "Sửa tài khoản": the one typed in with its SWIFT code,
 * "Deutsche Bank (DEUTDEFF)", which the accountant checks before paying abroad (1297-q5).
 */
export const getBankAccountBankLabel = (account: IPartnerBankAccount): string => {
  const bankName = getBankAccountBankName(account);
  return account.foreignBank === null ? bankName : `${bankName} (${account.foreignBank.swiftCode})`;
};

/** How a row, a menu and the merge page name an account: "Vietcombank · 0011004567890". */
export const formatBankAccount = (account: IPartnerBankAccount): string =>
  `${getBankAccountBankName(account)} · ${account.accountNo}`;

/** The accounts of a partner to merge, or merged: one out of use says so. */
export const formatMergeBankAccounts = (accounts: IPartnerBankAccount[], t: TTranslate): string[] =>
  accounts.map((account) =>
    account.isActive
      ? formatBankAccount(account)
      : t('merge.compare.inactiveAccount', { account: formatBankAccount(account) }),
  );

/**
 * An account with its number in full while the "Hiện" beside it shows the numbers of a person
 * (QT-34 b). A dialog opened from its row has the masked number again (QT-34 c).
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
 * the active account added first (QT-07 c). `accounts` is the list as the API gives it: the default
 * first, then those in use in the order they were added, the others last. Read again after that, the
 * list starts with the account that took the flag, so it is the one given then. `undefined` when no
 * other account is active: the partner is left without a default (QT-07 d).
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

/** Only an account in use can become the default. */
export const canBecomeDefault = ({ isActive, isDefault }: IPartnerBankAccount): boolean =>
  isActive && !isDefault;

/**
 * The columns of links at the end of the accounts, by the cells the user holds (QT-19 d, e): the one
 * of "Đặt làm mặc định", which Figma does not draw, is there while an account may take the flag.
 */
export const getBankAccountLinks = (
  accounts: IPartnerBankAccount[],
  { canUpdate, canDelete }: Pick<IPartnerBankAccountRowActions, 'canUpdate' | 'canDelete'>,
): TPartnerBankAccountLink[] => [
  ...(canUpdate ? (['edit'] as const) : []),
  ...(canUpdate && accounts.some(canBecomeDefault) ? (['setDefault'] as const) : []),
  ...(canDelete ? (['inUse', 'delete'] as const) : []),
];

/** Whether the account, taken out of use or deleted, hands the default flag on (QT-07 c). */
export const handsDefaultOn = (accounts: IPartnerBankAccount[], accountId: string): boolean => {
  const account = accounts.find(({ id }) => id === accountId);
  return (
    account !== undefined &&
    account.isDefault &&
    getNextDefaultBankAccount(accounts, account) !== undefined
  );
};

/**
 * What a change does to the default flag besides, if anything (UC 4.5, 3h): it goes to the account
 * ticked from the one that has it, on from the default taken out of use, or to the account used
 * again when there is none. `accounts` are those of the partner before the change.
 */
export const findDefaultMove = (
  accounts: IPartnerBankAccount[],
  accountId: string,
  { isActive, isDefault }: IUpdatePartnerBankAccountInput,
): TDefaultAccountMove | undefined => {
  if (isActive === true) return hasDefaultBankAccount(accounts) ? undefined : 'activate';
  if (isActive === false) return handsDefaultOn(accounts, accountId) ? 'deactivate' : undefined;
  return isDefault === true && hasDefaultBankAccount(accounts) ? 'save' : undefined;
};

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
 * account or of its partner meanwhile. A write that was to `move` the default flag too, undone half
 * way, names what was to be done and says that nothing changed (UC 4.5, 3h; MSG-CHUNG-36). One that
 * moves no flag is one thing to do, whose failure has the common words (FIN-03 mục 6).
 */
export const getBankAccountErrorText = (
  error: unknown,
  command: TPartnerCommand,
  t: TTranslate,
  tCommon: TFunction<'common'>,
  move?: TDefaultAccountMove,
): string => {
  if (move !== undefined && isUndoneWrite(error)) return t(`bank.rolledBack.${move}`);
  return hasErrorCode(error, EApiErrorCode.PartnerBankAccountInactive)
    ? t('bank.error.inactive')
    : getPartnerErrorText(error, command, t, tCommon);
};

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

/**
 * What the question of "Ngừng dùng" or "Xóa" says under its title: what becomes of the account and,
 * of the default one, which account takes its flag, or that none is left to (UC 4.5, steps 5 and 6;
 * QT-07 c, d). `accounts` is the list behind the question.
 */
export const describeBankAccountLoss = (
  command: 'deactivate' | 'delete',
  account: IPartnerBankAccount,
  accounts: IPartnerBankAccount[],
  t: TTranslate,
): string => {
  // The list may have moved the flag since the menu was opened.
  const current = accounts.find(({ id }) => id === account.id) ?? account;
  if (!current.isDefault) return t(`bank.${command}Description`);
  const next = getNextDefaultBankAccount(accounts, current);
  return next
    ? t(`bank.${command}DefaultMoves`, getBankAccountEnding(next))
    : t(`bank.${command}LastDefault`);
};
