import { EApiErrorCode, EExpenseItemMissing, EExpenseItemStatus } from '@finny/shared';

import { formatVnMomentText, getWriteErrorText, isApiError } from '@/lib';

import type { TFunction } from 'i18next';

interface IExpenseItemErrorTextContext {
  t: TFunction<'expenseItem'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/** What each refusal of UC 4.8, 4.9 quotes, in the order of `mentions`. */
const MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.ExpenseItemCodeTaken]: ['code'],
  [EApiErrorCode.ExpenseItemNameTaken]: ['code', 'name'],
  [EApiErrorCode.ExpenseItemNameTakenInactive]: ['code', 'name'],
  [EApiErrorCode.ExpenseItemParentNotGroup]: [],
  [EApiErrorCode.ExpenseItemParentInactive]: ['group'],
  [EApiErrorCode.ExpenseItemCostElementRequired]: [],
  [EApiErrorCode.ExpenseItemAccountNotForNature]: [],
  [EApiErrorCode.ExpenseItemOtherNeeds811]: [],
  [EApiErrorCode.ExpenseItemAccountInactive]: ['account'],
  [EApiErrorCode.ExpenseItemAccountNotShared]: [],
  [EApiErrorCode.ExpenseItemDocumentNameTaken]: [],
  [EApiErrorCode.ExpenseItemActiveIncomplete]: [],
  [EApiErrorCode.ExpenseItemActiveNotDeductibleIncomplete]: [],
  [EApiErrorCode.ExpenseItemCodeLocked]: [],
  [EApiErrorCode.ExpenseItemSystemLocked]: [],
  [EApiErrorCode.ExpenseItemSystemGroupLocked]: ['name'],
  [EApiErrorCode.ExpenseItemProjectCostLocked]: [],
  [EApiErrorCode.ExpenseItemProjectCostCannotDeactivate]: [],
  [EApiErrorCode.ExpenseItemInUse]: [],
  [EApiErrorCode.ExpenseItemGroupHasItems]: ['group', 'count'],
  [EApiErrorCode.ExpenseItemParentNotActive]: ['group'],
  [EApiErrorCode.ExpenseItemGroupHasActiveItems]: ['group', 'count'],
  [EApiErrorCode.ExpenseItemParentStopped]: ['group'],
};

/** 2a, 3a: the code, then what is missing. */
const MISSING_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.ExpenseItemActivationIncomplete,
  EApiErrorCode.ExpenseItemReactivationIncomplete,
]);

const MISSING_VALUES: ReadonlySet<string> = new Set(Object.values(EExpenseItemMissing));
const STATUS_VALUES: ReadonlySet<string> = new Set(Object.values(EExpenseItemStatus));

const describeMissing = (mentions: readonly string[], t: TFunction<'expenseItem'>): string =>
  mentions
    .filter((value) => MISSING_VALUES.has(value))
    .map((value) => t(`missing.${value}`))
    .join(', ');

/** Said with who did it: "Hạng mục … đã được …, đổi lúc" and "xóa lúc" (MSG-CHUNG-02, 10). */
const SOMEONE_ELSE_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.ExpenseItemChanged,
  EApiErrorCode.ExpenseItemRemoved,
]);

/** FIN-02 2.3 dòng 6: who did it and when; without both, the common words. */
const describeChange = (
  errorCode: string,
  mentions: readonly string[],
  { t, tCommon }: IExpenseItemErrorTextContext,
): string => {
  const [code = '', name = '', role = '', time = ''] = mentions;
  if (!name || !time) return tCommon('error.changedSinceRead');
  const values = {
    code,
    name,
    role: tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  };
  return t(`error.${errorCode}${role ? '' : '_NO_ROLE'}`, values);
};

/** The sentence of a failed request on the expense items, word for word as UC 4.8, 4.9 write it. */
export const getExpenseItemErrorText = (
  error: unknown,
  context: IExpenseItemErrorTextContext,
): string => {
  const { t, tAccount, tCommon, companyName, isAdministrator } = context;
  if (!isApiError(error)) return getWriteErrorText(error, tCommon);
  const { code, mentions } = error;
  if (SOMEONE_ELSE_CODES.has(code)) return describeChange(code, mentions, context);
  if (code === EApiErrorCode.ExpenseItemChangedByYou) {
    const [item = '', time = ''] = mentions;
    return t(`error.${code}`, { code: item, time: formatVnMomentText(time) });
  }
  if (MISSING_CODES.has(code)) {
    return t(`error.${code}`, { code: mentions[0] ?? '', missing: describeMissing(mentions, t) });
  }
  if (code === EApiErrorCode.ExpenseItemStatusChanged) {
    const [item = '', status = ''] = mentions;
    const label = STATUS_VALUES.has(status) ? t(`status.${status}`) : status;
    return t(`error.${code}`, { code: item, status: label });
  }
  const names = MENTIONS[code];
  if (names) {
    return t(`error.${code}`, Object.fromEntries(names.map((name, i) => [name, mentions[i]])));
  }
  if (code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return getWriteErrorText(error, tCommon);
};
