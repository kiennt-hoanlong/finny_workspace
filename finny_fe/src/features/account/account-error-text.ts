import { EApiErrorCode } from '@finny/shared';

import { formatVnMomentText, getWriteErrorText, isApiError } from '@/lib';

import { describeBalanceLeft, findBalanceRefusal } from './account-balance-text';
import { describeCatalogueRefusal, findCatalogueRefusal } from './account-catalogue-use-text';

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

/** UC 4.2 1c, 3b, 4d1: what uses the account; the codes follow the account code. */
const CATALOG_USE_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.AccountUsedByPendingCashSource,
  EApiErrorCode.AccountParentUsedByCashSource,
  EApiErrorCode.AccountUsedByDefaultAccount,
]);

/** Said with who did it: "đổi lúc" and "xóa lúc" (MSG-CHUNG-02, 10). */
const SOMEONE_ELSE_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.AccountChanged,
  EApiErrorCode.AccountRemoved,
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
 * Issue #25 câu 9, 4d1, 1c of the default accounts: what uses the account, by code, or how many
 * when one belongs to a company the viewer may not view.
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

/**
 * FIN-02 mục 2.3 dòng 6: who did it and when, their role only when they hold just one; without a
 * name (the system did), the common words.
 */
const describeChange = (
  { code: errorCode, mentions }: { code: EApiErrorCode; mentions: string[] },
  { t, tCommon }: IAccountErrorTextContext,
): string => {
  const [code = '', name = '', role = '', time = ''] = mentions;
  if (!name || !time) return tCommon('error.changedSinceRead');
  return t(`error.${errorCode}${role ? '' : '_NO_ROLE'}`, {
    code,
    name,
    role: tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  });
};

/** The sentence of a failed request on the chart, word for word as UC 4.1 and 4.2 write it. */
export const getAccountErrorText = (error: unknown, context: IAccountErrorTextContext): string => {
  const { t, tCommon, companyName, isAdministrator } = context;
  if (!isApiError(error)) return getWriteErrorText(error, tCommon);
  const balance = findBalanceRefusal(error);
  if (balance) return describeBalanceLeft(balance, t);
  const catalogues = findCatalogueRefusal(error);
  if (catalogues) return describeCatalogueRefusal(catalogues, t);
  if (CATALOG_USE_CODES.has(error.code)) return describeCatalogUse(error, t);
  if (SOMEONE_ELSE_CODES.has(error.code)) return describeChange(error, context);
  if (error.code === EApiErrorCode.AccountChangedByYou) {
    const [code = '', time = ''] = error.mentions;
    return t(`error.${error.code}`, { code, time: formatVnMomentText(time) });
  }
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
