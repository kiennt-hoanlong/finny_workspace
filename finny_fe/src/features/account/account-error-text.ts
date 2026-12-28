import { EApiErrorCode } from '@finny/shared';

import { getWriteErrorText, isApiError } from '@/lib';

import { describeBalanceLeft, findBalanceRefusal } from './account-balance-text';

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
  [EApiErrorCode.AccountCodeTaken]: ['code'],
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
  EApiErrorCode.AccountControlLooserThanParent,
  EApiErrorCode.AccountPolicyChangeDenied,
  EApiErrorCode.AccountHasActiveChildren,
  EApiErrorCode.AccountParentNotActive,
  EApiErrorCode.AccountStatusChanged,
  EApiErrorCode.AccountInUse,
  EApiErrorCode.AccountExportEmpty,
  EApiErrorCode.AccountUnlockRegulationRequired,
  EApiErrorCode.AccountUnlockRegulationInvalid,
]);

/** UC 4.2 1c, 4d1: another catalogue uses the account; the codes follow the account code. */
const CATALOG_USE_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.AccountUsedByCashSource,
  EApiErrorCode.AccountUsedByPendingCashSource,
  EApiErrorCode.AccountParentUsedByCashSource,
  EApiErrorCode.AccountUsedByExpenseItem,
  EApiErrorCode.AccountUsedBySampleEntry,
  EApiErrorCode.AccountUsedByDefaultAccount,
]);

/** A count the backend sends in the place of codes the viewer may not see (UC 4.2 1c). */
const COUNT_PATTERN = /^\d+$/;

/** A default account row the backend names as "voucher type name|LINE_ROLE" (US-09). */
const describeDefaultAccountRow = (row: string, t: TFunction<'account'>): string => {
  const [voucherType = '', lineRole = ''] = row.split('|');
  return t('defaultAccountUse.row', {
    voucherType: voucherType === '' ? t('defaultAccountUse.anyVoucherType') : voucherType,
    lineRole: t(`defaultAccountUse.lineRole.${lineRole}`, { defaultValue: lineRole }),
  });
};

/**
 * UC 4.2 1c, issue #25 câu 9: the cash sources or expense items that use the account, by code, or
 * how many when one belongs to a company the viewer may not view.
 */
const describeCatalogUse = (
  { code, mentions }: { code: EApiErrorCode; mentions: string[] },
  t: TFunction<'account'>,
): string => {
  const [account = '', ...sources] = mentions;
  const [only] = sources;
  const isCount = sources.length === 1 && only !== undefined && COUNT_PATTERN.test(only);
  const key = isCount ? `error.${code}_COUNT` : `error.${code}`;
  const names =
    code === EApiErrorCode.AccountUsedByDefaultAccount
      ? sources.map((row) => describeDefaultAccountRow(row, t)).join('; ')
      : sources.join(', ');
  return t(key, { code: account, sources: names, count: Number(only) });
};

/** The sentence of a failed request on the chart, word for word as UC 4.1 and 4.2 write it. */
export const getAccountErrorText = (
  error: unknown,
  { t, tCommon, companyName, isAdministrator }: IAccountErrorTextContext,
): string => {
  if (!isApiError(error)) return getWriteErrorText(error, tCommon);
  const balance = findBalanceRefusal(error);
  if (balance) return describeBalanceLeft(balance, t);
  if (CATALOG_USE_CODES.has(error.code)) return describeCatalogUse(error, t);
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
  return getWriteErrorText(error, tCommon);
};
