import {
  BASE_CURRENCY_CODE,
  EApiErrorCode,
  EApprovalBlockedAction,
  EApprovalRequestKind,
  EApprovalTargetType,
  ECompanyRole,
  IApiFieldError,
  MASKED_VISIBLE_DIGITS,
} from '@finny/shared';
import { CashSourceKind, CashSourceStatus } from '@prisma/client';

/**
 * FIN-02 UC 4.16: what a cash source may be and what may be done to it. Pure functions over what
 * the service reads, so the branches of the use case are tested without a database.
 */

/** The fields of the add and edit forms the rules read (Bảng 4.16). */
export interface ICashSourceDraft {
  name: string;
  kind: CashSourceKind;
  bankId: string | null;
  accountNumber: string | null;
  currencyCode: string;
  /** The code of the chosen accounting account; `null` when none was chosen. */
  accountCode: string | null;
  minBalance: number | null;
  maxCashBalance: number | null;
}

const error = (field: string, code: EApiErrorCode, mentions: string[] = []): IApiFieldError => ({
  field,
  code,
  mentions,
});

const isBlank = (text: string | null): boolean => (text ?? '').trim().length === 0;

/**
 * 3b, 3i, issue #22: cash boxes on 111, bank sources and e-wallets on 112; a foreign currency on
 * 1112 or 1122 and their children, VND never on them. Accounts are read by code.
 */
const findAccountError = (draft: ICashSourceDraft): IApiFieldError | null => {
  const code = draft.accountCode;
  if (code === null) {
    return error('accountId', EApiErrorCode.CashSourceAccountRequired);
  }
  if (!code.startsWith('111') && !code.startsWith('112')) {
    return error('accountId', EApiErrorCode.CashSourceAccountNotCash);
  }
  const group = draft.kind === CashSourceKind.CASH ? '111' : '112';
  const foreignGroup = `${group}2`;
  const isForeign = draft.currencyCode !== BASE_CURRENCY_CODE;
  const fits = isForeign
    ? code.startsWith(foreignGroup)
    : code.startsWith(group) && !code.startsWith(foreignGroup);
  return fits ? null : error('accountId', EApiErrorCode.CashSourceAccountMismatch);
};

/** 3c, 3d, 3e: what the kind of source asks for, and no negative amount, each under its field. */
const findKindErrors = (draft: ICashSourceDraft): IApiFieldError[] => {
  const errors: IApiFieldError[] = [];
  if (draft.kind === CashSourceKind.BANK) {
    if (isBlank(draft.bankId)) {
      errors.push(error('bankId', EApiErrorCode.CashSourceBankRequired));
    }
    if (isBlank(draft.accountNumber)) {
      errors.push(error('accountNumber', EApiErrorCode.CashSourceBankRequired));
    }
  }
  if ((draft.minBalance ?? 0) < 0) {
    errors.push(error('minBalance', EApiErrorCode.CashSourceAmountNegative));
  }
  const maximum = draft.maxCashBalance ?? 0;
  if (maximum < 0) {
    errors.push(error('maxCashBalance', EApiErrorCode.CashSourceAmountNegative));
  } else if (draft.kind === CashSourceKind.CASH && maximum === 0) {
    errors.push(error('maxCashBalance', EApiErrorCode.CashSourceMaxBalanceRequired));
  }
  return errors;
};

/**
 * Every field of the form that is wrong, each with its message (FIN-01 mục 6 dòng 8). What needs
 * the database (3a, 3g, 3k, a currency or account no longer usable) is checked by the service.
 */
export const findDraftErrors = (draft: ICashSourceDraft): IApiFieldError[] => {
  const errors: IApiFieldError[] = [];
  if (isBlank(draft.name)) {
    errors.push(error('name', EApiErrorCode.CashSourceNameRequired));
  }
  const accountError = findAccountError(draft);
  if (accountError) {
    errors.push(accountError);
  }
  return [...errors, ...findKindErrors(draft)];
};

/** Bảng 4.16 dòng 5: a provider is picked in the bank catalogue or typed, never both. */
export const pickWalletProvider = (input: {
  bankId: string | null;
  walletProvider: string | null;
}): string | null => (input.bankId ? null : input.walletProvider);

/** What is left in a source: in dong, or in its own currency once nothing is in dong. */
export interface ISourceLeft {
  amount: number;
  currencyCode: string;
}

/** QT-59 g, Ngừng dùng 3a: a foreign source is settled in both, and the dong are told first. */
export const findSourceLeft = (
  currencyCode: string,
  { balance, foreignBalance }: { balance: number; foreignBalance: number },
): ISourceLeft | null => {
  if (balance !== 0) {
    return { amount: balance, currencyCode: BASE_CURRENCY_CODE };
  }
  return foreignBalance === 0 ? null : { amount: foreignBalance, currencyCode };
};

/** QT-80 b, FIN-01 QT-37.2 a: who may keep the cash of a company. */
export const isEligibleCustodian = (
  roles: readonly ECompanyRole[],
  isDualRoleAllowed: boolean,
): boolean => {
  const allowed: readonly ECompanyRole[] = isDualRoleAllowed
    ? [ECompanyRole.Accountant, ECompanyRole.ChiefAccountant, ECompanyRole.Cashier]
    : [ECompanyRole.Cashier];
  return roles.some((role) => allowed.includes(role));
};

/** The fields Sửa 1a locks once a source is confirmed (QT-59 f); the code never changes (#23). */
const CONFIRMED_LOCKED_FIELDS = [
  'kind',
  'bankId',
  'walletProvider',
  'accountNumber',
  'currencyCode',
  'accountId',
] as const;

type TLockedField = 'code' | (typeof CONFIRMED_LOCKED_FIELDS)[number];

type TLockedValues = Record<TLockedField, string | null>;

/** The locked fields an edit would change, in the order of the form. */
export const findChangedLockedFields = (
  current: TLockedValues,
  next: TLockedValues,
  isConfirmed: boolean,
): TLockedField[] => {
  const locked: readonly TLockedField[] = isConfirmed
    ? ['code', ...CONFIRMED_LOCKED_FIELDS]
    : ['code'];
  return locked.filter((field) => (current[field] ?? null) !== (next[field] ?? null));
};

/** What may be done to a source from its row (UC 4.16 luồng sửa). */
export const ECashSourceAction = {
  Edit: 'EDIT',
  ChangeCustodian: 'CHANGE_CUSTODIAN',
  Deactivate: 'DEACTIVATE',
  Reactivate: 'REACTIVATE',
  Delete: 'DELETE',
} as const;

export type TCashSourceAction = (typeof ECashSourceAction)[keyof typeof ECashSourceAction];

const SAME_KIND: Partial<Record<TCashSourceAction, EApprovalRequestKind>> = {
  [ECashSourceAction.ChangeCustodian]: EApprovalRequestKind.CashSourceCustodianChange,
  [ECashSourceAction.Deactivate]: EApprovalRequestKind.CashSourceDeactivate,
  [ECashSourceAction.Reactivate]: EApprovalRequestKind.CashSourceReactivate,
};

/**
 * Whether an action is refused, and with which code, from the status and what waits for the CEO.
 * - a second request of the same kind: 1a (QT-37.7);
 * - a source waiting to be created or to change custodian is locked whole (QT-37.1, QT-93 f);
 * - while a stop waits, it is still edited and its custodian changed, not deleted (issue #20,
 *   decided by the user on 18/12/2026);
 * - an inactive source keeps to its name and keeps its custodian (issue #20);
 * - a status it already has (FIN-01 mục 6 dòng 12).
 */
export const findActionRefusal = (
  status: CashSourceStatus,
  pendingKinds: readonly EApprovalRequestKind[],
  action: TCashSourceAction,
): EApiErrorCode | null => {
  const sameKind = SAME_KIND[action];
  if (sameKind && pendingKinds.includes(sameKind)) {
    return EApiErrorCode.ApprovalAlreadyPending;
  }
  const isWholeLocked =
    status === CashSourceStatus.PENDING ||
    pendingKinds.includes(EApprovalRequestKind.CashSourceCreate) ||
    pendingKinds.includes(EApprovalRequestKind.CashSourceCustodianChange);
  if (isWholeLocked) {
    return EApiErrorCode.ApprovalTargetLocked;
  }
  if (pendingKinds.length > 0 && action === ECashSourceAction.Delete) {
    return EApiErrorCode.ApprovalTargetLocked;
  }
  if (status === CashSourceStatus.INACTIVE && action === ECashSourceAction.ChangeCustodian) {
    return EApiErrorCode.CashSourceInactiveLocked;
  }
  const isWrongStatus =
    (action === ECashSourceAction.Deactivate && status !== CashSourceStatus.ACTIVE) ||
    (action === ECashSourceAction.Reactivate && status !== CashSourceStatus.INACTIVE);
  return isWrongStatus ? EApiErrorCode.CashSourceStatusChanged : null;
};

const MASK = '********';

/**
 * QT-59 k: only the last four digits, behind the same eight stars on every row, so the column
 * lines up and the length of the number is not told (user, 18/12/2026).
 */
export const maskAccountNumber = (accountNumber: string): string =>
  accountNumber.length <= MASKED_VISIBLE_DIGITS
    ? accountNumber
    : `${MASK}${accountNumber.slice(-MASKED_VISIBLE_DIGITS)}`;

/**
 * QT-80 d, FIN-01 QT-36b a: the active sources whose custodian holds no cashier role; while any
 * is left, "Được kiêm nhiệm" stays on.
 */
export const findSourcesKeptByNonCashier = (
  sources: readonly {
    name: string;
    status: CashSourceStatus;
    custodianRoles: readonly ECompanyRole[];
  }[],
): string[] =>
  sources
    .filter(
      (source) =>
        source.status === CashSourceStatus.ACTIVE &&
        !source.custodianRoles.includes(ECompanyRole.Cashier),
    )
    .map((source) => source.name);

/** FIN-21 4.9 1d: what each action is called in "chưa sửa/xóa/đổi trạng thái được". */
const BLOCKED_ACTIONS: Readonly<Record<TCashSourceAction, EApprovalBlockedAction>> = {
  [ECashSourceAction.Edit]: EApprovalBlockedAction.Update,
  [ECashSourceAction.ChangeCustodian]: EApprovalBlockedAction.Update,
  [ECashSourceAction.Deactivate]: EApprovalBlockedAction.ChangeStatus,
  [ECashSourceAction.Reactivate]: EApprovalBlockedAction.ChangeStatus,
  [ECashSourceAction.Delete]: EApprovalBlockedAction.Delete,
};

/**
 * What a refusal of `findActionRefusal` quotes: 1a and 1d name the record (MSG-CHUNG-09), 1d with
 * what was refused on it; the others, the code of the cash source.
 */
export const composeActionRefusalMentions = (
  refusal: EApiErrorCode,
  code: string,
  action: TCashSourceAction,
): string[] => {
  if (refusal === EApiErrorCode.ApprovalAlreadyPending) {
    return [EApprovalTargetType.CashSource, code];
  }
  if (refusal === EApiErrorCode.ApprovalTargetLocked) {
    return [EApprovalTargetType.CashSource, code, BLOCKED_ACTIONS[action]];
  }
  return [code];
};

/**
 * 3a naming the code and the company (MSG-CHUNG-24), or FIN-21 4.9 1a when the code is a cash
 * source still waiting for the CEO to be created: the latter names it (MSG-CHUNG-09), as every
 * refusal of a record that waits does.
 */
export const composeCodeTakenError = (
  isPending: boolean,
  code: string,
  companyName: string,
): IApiFieldError =>
  isPending
    ? error('code', EApiErrorCode.ApprovalAlreadyPending, [EApprovalTargetType.CashSource, code])
    : error('code', EApiErrorCode.CashSourceCodeTaken, [code, companyName]);
