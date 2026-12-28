import {
  BASE_CURRENCY_CODE,
  EApiErrorCode,
  EApprovalRequestKind,
  ECashSourceKind,
  ECashSourceStatus,
} from '@finny/shared';

import { CASH_SOURCE_PAGE_SIZE } from './config';

import type { ICashSource, ICashSourceInput, ICashSourceOptions } from '@finny/shared';

import type { ICashSourceFormValues } from './schemas';
import type { TCashSourceSortKey, TSortDirection } from './search-params';

/** A button of a row: not there, there, or dimmed while the CEO decides (QT-93 f). */
export type TCashSourceActionState = 'hidden' | 'enabled' | 'locked';

export interface ICashSourceActions {
  edit: TCashSourceActionState;
  changeCustodian: TCashSourceActionState;
  deactivate: TCashSourceActionState;
  reactivate: TCashSourceActionState;
  delete: TCashSourceActionState;
  /** "Rút đề nghị", for the requester only. */
  withdraw: boolean;
}

export type TCashSourceAction = Exclude<keyof ICashSourceActions, 'withdraw'> | 'withdraw';

export interface ICashSourceActionItem {
  action: TCashSourceAction;
  state: Exclude<TCashSourceActionState, 'hidden'>;
}

/** Order of the row actions; "Xóa" last, after the separator of the menu. */
const ACTION_ORDER: Exclude<TCashSourceAction, 'withdraw'>[] = [
  'edit',
  'changeCustodian',
  'deactivate',
  'reactivate',
  'delete',
];

/**
 * Issue #24 phần 7 (user, 18/12/2026): one button on the row, "Rút đề nghị" for the requester or
 * else "Sửa"; every other action shown goes into the "⋯" menu, in order.
 */
export const splitCashSourceActions = (
  actions: ICashSourceActions,
): { primary: ICashSourceActionItem | null; menu: ICashSourceActionItem[] } => {
  const shown = [
    ...(actions.withdraw ? [{ action: 'withdraw' as const, state: 'enabled' as const }] : []),
    ...ACTION_ORDER.flatMap((action) => {
      const state = actions[action];
      return state === 'hidden' ? [] : [{ action, state }];
    }),
  ];
  const [primary = null, ...menu] = shown;
  return primary && (primary.action === 'withdraw' || primary.action === 'edit')
    ? { primary, menu }
    : { primary: null, menu: shown };
};

const stateOf = (isShown: boolean, isLocked: boolean): TCashSourceActionState => {
  if (!isShown) return 'hidden';
  return isLocked ? 'locked' : 'enabled';
};

/**
 * The buttons of a row (UC 4.16 luồng sửa, QT-93 f, "Khóa khi có đề nghị chờ" of the plan): a
 * source waiting to be created shows only "Rút đề nghị" (FIN-21 kiểm thêm #4); one waiting for a
 * new custodian is locked whole; while a stop waits it is still edited and its custodian changed;
 * while a restart waits only its name is edited. An inactive source keeps its custodian (#20).
 */
export const getCashSourceActions = (
  source: ICashSource,
  { canUpdate, canDelete }: { canUpdate: boolean; canDelete: boolean },
): ICashSourceActions => {
  const pending = new Set(source.pendingKinds);
  const isWaitingCreation =
    source.status === ECashSourceStatus.Pending ||
    pending.has(EApprovalRequestKind.CashSourceCreate);
  const isWholeLocked = pending.has(EApprovalRequestKind.CashSourceCustodianChange);
  const isActive = source.status === ECashSourceStatus.Active;
  const isInactive = source.status === ECashSourceStatus.Inactive;
  const show = (isAllowed: boolean): boolean => isAllowed && !isWaitingCreation;
  return {
    edit: stateOf(show(canUpdate), isWholeLocked),
    changeCustodian: stateOf(show(canUpdate && !isInactive), isWholeLocked),
    deactivate: stateOf(
      show(canDelete && isActive),
      isWholeLocked || pending.has(EApprovalRequestKind.CashSourceDeactivate),
    ),
    reactivate: stateOf(
      show(canDelete && isInactive),
      pending.has(EApprovalRequestKind.CashSourceReactivate),
    ),
    delete: stateOf(show(canDelete), pending.size > 0),
    withdraw: source.withdrawableRequestId !== null,
  };
};

export type TCashSourceLabel =
  'pendingCustodian' | 'pendingDeactivate' | 'pendingReactivate' | 'needsCustodianChange';

/**
 * The labels beside the status (UC 4.16 bước 1, QT-59 e, l): what waits, and a custodian to change.
 */
export const getCashSourceLabels = (source: ICashSource): TCashSourceLabel[] => [
  ...(source.pendingKinds.includes(EApprovalRequestKind.CashSourceCustodianChange)
    ? (['pendingCustodian'] as const)
    : []),
  ...(source.pendingKinds.includes(EApprovalRequestKind.CashSourceDeactivate)
    ? (['pendingDeactivate'] as const)
    : []),
  ...(source.pendingKinds.includes(EApprovalRequestKind.CashSourceReactivate)
    ? (['pendingReactivate'] as const)
    : []),
  ...(source.needsCustodianChange ? (['needsCustodianChange'] as const) : []),
];

/**
 * Dùng lại 3a, 3b (QT-59 o): why an inactive source is not sent to be used again. The currency is
 * told alone when both are out of use, as the backend does; `null` when it may be sent.
 */
export const findRestartRefusal = (
  source: Pick<ICashSource, 'isCurrencyActive' | 'isAccountUsable'>,
): EApiErrorCode | null => {
  if (!source.isCurrencyActive) {
    return EApiErrorCode.CashSourceReactivateCurrencyInactive;
  }
  return source.isAccountUsable ? null : EApiErrorCode.CashSourceReactivateAccountUnusable;
};

/** What the edit form shows read only (Sửa 1a, issues #20, #23). */
export interface ICashSourceFormRules {
  isEdit: boolean;
  /** Kind, bank, account number, currency and account, once the CEO confirmed it (QT-59 f). */
  areConfirmedFieldsLocked: boolean;
  /** An inactive source: its name only (issue #20). */
  isOnlyNameEditable: boolean;
}

export const getCashSourceFormRules = (source: ICashSource | null): ICashSourceFormRules => ({
  isEdit: source !== null,
  areConfirmedFieldsLocked: source?.isConfirmed === true,
  isOnlyNameEditable: source?.status === ECashSourceStatus.Inactive,
});

/** "Thêm nguồn tiền": a bank account in VND, kept by the chief accountant when eligible. */
export const toNewCashSourceValues = (options: ICashSourceOptions): ICashSourceFormValues => ({
  code: '',
  name: '',
  kind: ECashSourceKind.Bank,
  bankId: '',
  walletProvider: '',
  accountNumber: '',
  branch: '',
  currencyCode: BASE_CURRENCY_CODE,
  accountId: '',
  custodianUserId: options.defaultCustodianId ?? '',
  minBalance: null,
  maxCashBalance: null,
  confirmationFile: null,
});

export const toCashSourceValues = (source: ICashSource): ICashSourceFormValues => ({
  code: source.code,
  name: source.name,
  kind: source.kind,
  bankId: source.bank?.id ?? '',
  walletProvider: source.walletProvider ?? '',
  accountNumber: source.accountNumber ?? '',
  branch: source.branch ?? '',
  currencyCode: source.currencyCode,
  accountId: source.account.id,
  custodianUserId: source.custodian.id,
  minBalance: source.minBalance,
  maxCashBalance: source.maxCashBalance,
  confirmationFile: source.confirmationFile,
});

const textOrNull = (text: string): string | null => (text.trim() === '' ? null : text.trim());

/**
 * The body of a save. Only a bank or an e-wallet has a bank and an account number, only an
 * e-wallet a provider typed in when no bank is picked, only a bank a confirmation (Bảng 4.16 rows 5, 6, 13).
 */
export const toCashSourceInput = (
  values: ICashSourceFormValues,
  confirmationFileId: string | null,
): ICashSourceInput => {
  const hasAccount = values.kind !== ECashSourceKind.Cash;
  const bankId = hasAccount ? textOrNull(values.bankId) : null;
  const isProviderTyped = values.kind === ECashSourceKind.EWallet && bankId === null;
  return {
    name: values.name.trim(),
    kind: values.kind,
    bankId,
    walletProvider: isProviderTyped ? textOrNull(values.walletProvider) : null,
    accountNumber: hasAccount ? textOrNull(values.accountNumber) : null,
    branch: textOrNull(values.branch),
    currencyCode: values.currencyCode,
    accountId: values.accountId,
    minBalance: values.minBalance,
    maxCashBalance: values.maxCashBalance,
    confirmationFileId: values.kind === ECashSourceKind.Bank ? confirmationFileId : null,
  };
};

/**
 * QT-93 b: the row selected once one leaves the list, the row above it, or the one below when it
 * was the first; `null` when the list is left empty.
 */
export const getRowAfterRemoval = (
  rows: readonly ICashSource[],
  removedId: string,
): string | null => {
  const place = rows.findIndex(({ id }) => id === removedId);
  if (place < 0) return null;
  return rows[place - 1]?.id ?? rows[place + 1]?.id ?? null;
};

/** The text a column sorts by. */
const SORT_VALUES: Record<TCashSourceSortKey, (source: ICashSource) => string> = {
  code: ({ code }) => code,
  name: ({ name }) => name,
  kind: ({ kind }) => kind,
  bank: ({ bank, walletProvider }) => bank?.shortName ?? walletProvider ?? '',
  accountNumber: ({ accountNumber }) => accountNumber ?? '',
  currency: ({ currencyCode }) => currencyCode,
  account: ({ account }) => account.code,
  custodian: ({ custodian }) => custodian.fullName,
  status: ({ status }) => status,
};

const COLLATOR = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

/** FIN-02 mục 2.3 dòng 7: the rows by the column pressed, ties by code. */
export const sortCashSources = (
  rows: readonly ICashSource[],
  key: TCashSourceSortKey,
  direction: TSortDirection,
): ICashSource[] => {
  const sign = direction === 'asc' ? 1 : -1;
  const valueOf = SORT_VALUES[key];
  return [...rows].sort(
    (a, b) => sign * COLLATOR.compare(valueOf(a), valueOf(b)) || COLLATOR.compare(a.code, b.code),
  );
};

/** The rows of one page of CASH_SOURCE_PAGE_SIZE, the first page being 1. */
/** A page read from the URL, kept between the first and the last page of `total` rows. */
export const clampCashSourcePage = (page: number, total: number): number =>
  Math.min(Math.max(1, page), Math.max(1, Math.ceil(total / CASH_SOURCE_PAGE_SIZE)));

export const getCashSourcePage = (rows: readonly ICashSource[], page: number): ICashSource[] =>
  rows.slice((page - 1) * CASH_SOURCE_PAGE_SIZE, page * CASH_SOURCE_PAGE_SIZE);

/**
 * QT-93 a: a URL naming a selected row but no page (a write, "Mở bản ghi đích", the link of a
 * lock) opens the page holding that row; a page the user turned to stays.
 */
export const resolveCashSourcePage = (
  askedPage: number | null,
  sortedRows: readonly ICashSource[],
  selectedId: string | null,
): number => {
  if (askedPage !== null) return clampCashSourcePage(askedPage, sortedRows.length);
  const place = sortedRows.findIndex(({ id }) => id === selectedId);
  return place < 0 ? 1 : Math.floor(place / CASH_SOURCE_PAGE_SIZE) + 1;
};
