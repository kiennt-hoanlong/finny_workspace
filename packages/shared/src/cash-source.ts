import { ECashSourceKind } from './accounting-lookups';
import { EApiErrorCode } from './api-error';
import { EApprovalRequestKind, IApprovalSendInput } from './approval-request';
import { IStoredFileRef } from './stored-file';

/**
 * FIN-02 cash sources (UC 4.16): the cash boxes, bank accounts and e-wallets of a company. The
 * values match the Prisma enums `CashSourceKind` and `CashSourceStatus`.
 */

/** Bảng 4.16 row 14: PENDING while its creation waits for the CEO. */
export const ECashSourceStatus = {
  Pending: 'PENDING',
  Active: 'ACTIVE',
  Inactive: 'INACTIVE',
} as const;

export type ECashSourceStatus = (typeof ECashSourceStatus)[keyof typeof ECashSourceStatus];

/** What a save lets through but points out (3f, 3k). */
export const ECashSourceWarning = {
  /** 3f: a bank source with no confirmation of the bank. */
  MissingFile: 'MISSING_FILE',
  /** 3k: another company's source has the same account number. */
  AccountNumberElsewhere: 'ACCOUNT_NUMBER_ELSEWHERE',
} as const;

export type ECashSourceWarning = (typeof ECashSourceWarning)[keyof typeof ECashSourceWarning];

/** Bảng 4.16. */
export const CASH_SOURCE_CODE_MAX_LENGTH = 30;
export const CASH_SOURCE_NAME_MAX_LENGTH = 200;
export const CASH_SOURCE_ACCOUNT_NUMBER_MAX_LENGTH = 50;
export const CASH_SOURCE_BRANCH_MAX_LENGTH = 255;
export const CASH_SOURCE_WALLET_PROVIDER_MAX_LENGTH = 200;
/** FIN-02 mục 2.3 dòng 15: letters without marks, digits and - _ . */
export const CASH_SOURCE_CODE_PATTERN = /^[A-Za-z0-9._-]+$/;

/** A cash source as the working company sees it. */
export interface ICashSource {
  id: string;
  code: string;
  name: string;
  kind: ECashSourceKind;
  bank: { id: string; shortName: string } | null;
  walletProvider: string | null;
  /** All but the last four digits hidden for a viewer with View only (QT-59 k). */
  accountNumber: string | null;
  isAccountNumberMasked: boolean;
  branch: string | null;
  currencyCode: string;
  account: { id: string; code: string; name: string };
  custodian: { id: string; fullName: string };
  minBalance: number | null;
  maxCashBalance: number | null;
  confirmationFile: IStoredFileRef | null;
  status: ECashSourceStatus;
  /** 3f: a bank source with no confirmation of the bank. */
  isMissingFile: boolean;
  /** QT-59 l: its custodian resigned or is locked; never on an inactive source (issue #20). */
  needsCustodianChange: boolean;
  /** What waits for the CEO (QT-59 e, QT-93 f). */
  pendingKinds: EApprovalRequestKind[];
  /** The request the viewer sent and may withdraw ("Rút đề nghị"). */
  withdrawableRequestId: string | null;
  /** Confirmed once by the CEO: the five fields of QT-59 f are locked. */
  isConfirmed: boolean;
  /** Its account is in use and still posted to at the company; without it no "Dùng lại" (3b). */
  isAccountUsable: boolean;
  /** The currency is in use; otherwise the source cannot be used again (Dùng lại 3a, QT-59 o). */
  isCurrencyActive: boolean;
  /** The version a write on it is made on (`expectedUpdatedAt`); a request sent leaves it. */
  updatedAt: string;
}

export interface ICashSourceQuery {
  kind?: ECashSourceKind;
  /** Without it, inactive sources are left out (UC 4.16 bước 1). */
  status?: ECashSourceStatus;
  isMissingFile?: boolean;
}

/** The fields of the add and edit forms (Bảng 4.16). */
export interface ICashSourceInput {
  name: string;
  kind: ECashSourceKind;
  bankId: string | null;
  walletProvider: string | null;
  accountNumber: string | null;
  branch: string | null;
  currencyCode: string;
  accountId: string;
  minBalance: number | null;
  maxCashBalance: number | null;
  confirmationFileId: string | null;
}

export interface ICreateCashSourceInput extends ICashSourceInput {
  code: string;
  custodianUserId: string;
}

/** "Lưu" of the add form, then "Gửi" of the send dialog. */
export interface ISendCashSourceInput extends ICreateCashSourceInput, IApprovalSendInput {}

export interface IUpdateCashSourceInput extends ICashSourceInput {
  /** `updatedAt` as the form read it: a newer one is refused (FIN-01 mục 6 dòng 7). */
  expectedUpdatedAt: string;
}

/** "Ngừng dùng", "Dùng lại": sent to the CEO, about the source as it was read. */
export interface ISendCashSourceChangeInput extends IApprovalSendInput {
  expectedUpdatedAt: string;
}

export interface IChangeCustodianInput extends ISendCashSourceChangeInput {
  custodianUserId: string;
}

/** What a check or a save lets through but points out. */
export interface ICashSourceCheck {
  warnings: ECashSourceWarning[];
}

export interface ICashSourceSaved extends ICashSourceCheck {
  source: ICashSource;
}

/** What the add form offers (UC 4.16 bước 2). */
export interface ICashSourceOptions {
  /** Every postable account; 111 and 112 first under "Gợi ý". */
  accounts: { id: string; code: string; name: string; isSuggested: boolean }[];
  /** The active users who may keep the cash (QT-80). */
  custodians: { id: string; fullName: string }[];
  /** The chief accountant of the company, when eligible (QT-80 c). */
  defaultCustodianId: string | null;
}

/** What 3c, 3d and 3e read: the backend from the request, the form while it is typed in. */
export interface ICashSourceKindDraft {
  kind: ECashSourceKind;
  bankId: string | null;
  accountNumber: string | null;
  minBalance: number | null;
  maxCashBalance: number | null;
}

/** A field of the form and the rule it breaks. */
export interface ICashSourceKindIssue {
  field: 'bankId' | 'accountNumber' | 'minBalance' | 'maxCashBalance';
  code: EApiErrorCode;
}

const isBlank = (text: string | null): boolean => (text ?? '').trim() === '';

/**
 * 3c, 3d, 3e of UC 4.16: what the kind of source asks for, and no negative amount, each under its
 * field. They need no data, so the form tells them with its other fields (FIN-01 mục 6 dòng 8).
 */
export const findCashSourceKindIssues = (draft: ICashSourceKindDraft): ICashSourceKindIssue[] => {
  const issues: ICashSourceKindIssue[] = [];
  if (draft.kind === ECashSourceKind.Bank) {
    if (isBlank(draft.bankId)) {
      issues.push({ field: 'bankId', code: EApiErrorCode.CashSourceBankRequired });
    }
    if (isBlank(draft.accountNumber)) {
      issues.push({ field: 'accountNumber', code: EApiErrorCode.CashSourceBankRequired });
    }
  }
  if ((draft.minBalance ?? 0) < 0) {
    issues.push({ field: 'minBalance', code: EApiErrorCode.CashSourceAmountNegative });
  }
  const maximum = draft.maxCashBalance ?? 0;
  if (maximum < 0) {
    issues.push({ field: 'maxCashBalance', code: EApiErrorCode.CashSourceAmountNegative });
  } else if (draft.kind === ECashSourceKind.Cash && maximum === 0) {
    issues.push({ field: 'maxCashBalance', code: EApiErrorCode.CashSourceMaxBalanceRequired });
  }
  return issues;
};
