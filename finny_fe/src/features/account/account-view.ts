import {
  ACCOUNT_TRACKING_FIELDS,
  EAccountScope,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';

import type {
  IAccountRaisePreview,
  IAccountView,
  ICreateAccountInput,
  IRecordHistoryEntry,
  IUpdateAccountInput,
  TAccountTracking,
  TRecordHistoryValue,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TTreeNodeKind } from '@mindra-ui';

import type { TAccountCreateFormInput, TAccountFormInput, TAccountFormValues } from './schemas';

export interface IAccountTreeLine {
  row: IAccountView;
  kind: TTreeNodeKind;
  depth: number;
}

/**
 * The lines of the tree on screen. The API gives the rows by code, so each account comes right
 * after its parent; the rows under a closed account are left out.
 */
export const getAccountTreeLines = (
  rows: readonly IAccountView[],
  closedIds: ReadonlySet<string>,
): IAccountTreeLine[] => {
  const lines: IAccountTreeLine[] = [];
  let closedLevel: number | null = null;
  rows.forEach((row, index) => {
    if (closedLevel !== null && row.level > closedLevel) return;
    const isClosed = closedIds.has(row.id);
    closedLevel = isClosed ? row.level : null;
    const isBranch = (rows[index + 1]?.level ?? 0) > row.level;
    let kind: TTreeNodeKind = 'leaf';
    if (isBranch) kind = isClosed ? 'collapsed' : 'expanded';
    lines.push({ row, kind, depth: row.level - 1 });
  });
  return lines;
};

/** The tracking dimensions of an account (Bảng 4.2 rows 11 to 17). */
export const getTracking = ({
  tracksPartner,
  tracksForeignCurrency,
  requiresEmployee,
  requiresDepartment,
  requiresProject,
  requiresExpenseItem,
  requiresCashSource,
}: TAccountTracking): TAccountTracking => ({
  tracksPartner,
  tracksForeignCurrency,
  requiresEmployee,
  requiresDepartment,
  requiresProject,
  requiresExpenseItem,
  requiresCashSource,
});

/** QT-60 a: a cash source belongs to an account of these groups only. */
const CASH_GROUPS = ['111', '112'];

/** Bảng 4.2 dòng 17: "Nguồn tiền" is asked of the accounts under 111 and 112. */
export const isCashGroupCode = (code: string): boolean =>
  CASH_GROUPS.some((group) => code.startsWith(group));

/**
 * UC 4.2 bước 2: the form of a new child, filled from its parent. The code starts as the
 * parent's (4f); an own account of the working company is the default scope (Bảng 4.2 row 1).
 */
export const getChildFormDefaults = (parent: IAccountView): TAccountFormValues => ({
  scope: EAccountScope.Company,
  parentId: parent.id,
  code: parent.code,
  name: '',
  nameEn: '',
  type: parent.type,
  balanceNature: parent.balanceNature ?? '',
  ...getTracking(parent),
  isForeignMonetaryItem: parent.isForeignMonetaryItem,
  postingLocked: false,
  manualControlLevel: parent.manualControlLevel,
});

/** The tracking dimensions an account has on, as the tree and the export name them. */
export const getTrackingLabels = (account: TAccountTracking, t: TFunction<'account'>): string[] =>
  ACCOUNT_TRACKING_FIELDS.filter((field) => account[field]).map((field) => t(`tracking.${field}`));

/** The form of "Sửa", filled with the account as it is. */
export const toAccountFormValues = (account: IAccountView): TAccountFormValues => ({
  scope: account.isOwn ? EAccountScope.Company : EAccountScope.Shared,
  parentId: account.parentId,
  code: account.code,
  name: account.name,
  nameEn: account.nameEn ?? '',
  type: account.type,
  balanceNature: account.balanceNature ?? '',
  ...getTracking(account),
  isForeignMonetaryItem: account.isForeignMonetaryItem,
  postingLocked: account.postingLocked,
  manualControlLevel: account.manualControlLevel,
});

/**
 * "Thêm tài khoản con": the level is left out while it is the parent's, so whoever lacks
 * "Đổi chính sách" can still add a child (QT-81).
 */
export const composeCreateInput = (
  { nameEn, manualControlLevel, ...values }: TAccountCreateFormInput,
  parent: IAccountView,
): ICreateAccountInput => ({
  ...values,
  nameEn: nameEn === '' ? null : nameEn,
  ...(manualControlLevel === parent.manualControlLevel ? {} : { manualControlLevel }),
});

/** Luồng sửa 3, 4: the save lifts the posting lock (QT-11 c). */
export const isUnlockingAccount = (
  account: Pick<IAccountView, 'postingLocked'>,
  values: Pick<TAccountFormInput, 'postingLocked'>,
): boolean => account.postingLocked && !values.postingLocked;

/**
 * "Sửa": the version the account was read with (mục 2.3 dòng 6) and the fields an edit may change.
 * The level only when it changed (3c); the posting lock only when it changed, lifting it with the
 * regulation chosen as its ground (3a).
 */
export const composeUpdateInput = (
  account: IAccountView,
  values: TAccountFormInput,
): IUpdateAccountInput => ({
  expectedUpdatedAt: account.updatedAt,
  name: values.name,
  nameEn: values.nameEn === '' ? null : values.nameEn,
  ...getTracking(values),
  isForeignMonetaryItem: values.isForeignMonetaryItem,
  ...(values.postingLocked && !account.postingLocked ? { postingLocked: true } : {}),
  ...(isUnlockingAccount(account, values)
    ? { postingLocked: false, unlockRegulationId: values.unlockRegulationId || null }
    : {}),
  ...(values.manualControlLevel === account.manualControlLevel
    ? {}
    : { manualControlLevel: values.manualControlLevel }),
});

const HISTORY_CHANGE_KEYS: Partial<Record<ERecordHistoryChange, string>> = {
  [ERecordHistoryChange.Created]: 'history.created',
  [ERecordHistoryChange.Deactivated]: 'history.deactivated',
  [ERecordHistoryChange.Reactivated]: 'history.reactivated',
};

/** One line of "Lịch sử thay đổi": the change, or the field with its value before and after. */
export const describeHistoryEntry = (
  entry: IRecordHistoryEntry,
  t: TFunction<'account'>,
): string => {
  const changeKey = HISTORY_CHANGE_KEYS[entry.change];
  if (changeKey) return t(changeKey);
  const show = (value: TRecordHistoryValue): string => {
    if (typeof value === 'boolean') return value ? t('detail.yes') : t('detail.no');
    if (value === null) return '';
    return entry.field === ERecordHistoryField.ManualControlLevel ? t(`control.${value}`) : value;
  };
  const field = entry.field ? t(`history.field.${entry.field}`) : '';
  const line = `${field}: ${show(entry.before)} → ${show(entry.after)}`;
  return entry.followedCode
    ? `${line} ${t('history.followed', { code: entry.followedCode })}`
    : line;
};

/**
 * Issue #14: the children a raise names, "64171, 64172", with the own accounts of the companies
 * the user does not see only counted: "13881 và 1 tài khoản của pháp nhân khác".
 */
export const composeRaisedList = (
  { codes, otherCompanyCount }: IAccountRaisePreview,
  t: TFunction<'account'>,
): string => {
  const others = t('dialog.raiseOthers', { count: otherCompanyCount });
  if (otherCompanyCount === 0) return codes.join(', ');
  if (codes.length === 0) return others;
  return t('dialog.raiseListAnd', { codes: codes.join(', '), others });
};

interface IPasteInto {
  value: string;
  start: number;
  end: number;
  pasted: string;
  max: number;
}

/**
 * Issue #7: text pasted over the selection of a field limited to `max` characters. What is past
 * the limit is cut, and the field says so.
 */
export const composePastedValue = ({ value, start, end, pasted, max }: IPasteInto) => {
  const next = value.slice(0, start) + pasted + value.slice(end);
  return { value: next.slice(0, max), isCut: next.length > max };
};

/** Issue #7 câu 1: a letter typed in the code is not taken. */
export const keepDigits = (text: string): string => text.replace(/\D/g, '');
