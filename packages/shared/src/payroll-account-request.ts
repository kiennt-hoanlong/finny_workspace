/**
 * FIN-01 UC 4.8, sequence diagram 9: nobody types a payroll account straight into a record. The
 * employee sends a request for their own record on "Hồ sơ của tôi", with the bank document, and
 * another person decides it (QT-44.2, QT-44.5).
 */
import { normalizePersonalNumber } from './employee';
import type { ICodedRef } from './partner';
import type { EEmployeeWarning, IEmployeeRef } from './employee';

export const EPayrollRequestKind = {
  /** The first account of a record: nothing to replace. */
  Add: 'ADD',
  Change: 'CHANGE',
  /** The employee closed the account and has no new one yet (QT-44.2 h). */
  Remove: 'REMOVE',
} as const;

export type EPayrollRequestKind = (typeof EPayrollRequestKind)[keyof typeof EPayrollRequestKind];

export const EPayrollRequestStatus = {
  Pending: 'PENDING',
  Approved: 'APPROVED',
  Rejected: 'REJECTED',
  Withdrawn: 'WITHDRAWN',
} as const;

export type EPayrollRequestStatus =
  (typeof EPayrollRequestStatus)[keyof typeof EPayrollRequestStatus];

/**
 * Who confirms a request (Bảng 3.2), fixed when it is sent and never changed (QT-44.5 e). The head
 * of the HR department is a position: the head of the department that carries the mark "Là Bộ phận
 * Nhân sự" (QT-17 h), not one of the company roles.
 */
export const EPayrollConfirmerRole = {
  HrHead: 'HR_HEAD',
  Ceo: 'CEO',
} as const;

export type EPayrollConfirmerRole =
  (typeof EPayrollConfirmerRole)[keyof typeof EPayrollConfirmerRole];

// FIN-01 QT-44.1, Bảng 4.8b.
/** Letters without marks and digits, 34 at most, of a number `normalizePayrollAccountNo` went over. */
export const BANK_ACCOUNT_NO_PATTERN = /^[A-Z0-9]{1,34}$/;

/**
 * A payroll account number as stored and compared: no spaces nor dashes, letters in capitals
 * (QT-44.1 d). `minhan-6868` is `MINHAN6868`. Only a to z change: `toUpperCase` would turn a letter
 * the rule refuses, such as `\u017f`, into one it takes.
 */
export const normalizePayrollAccountNo = (value: string): string =>
  normalizePersonalNumber(value).replace(/[a-z]+/g, (letters) => letters.toUpperCase());

export const BANK_ACCOUNT_HOLDER_MAX_LENGTH = 255;
export const PAYROLL_REQUEST_REASON_MAX_LENGTH = 500;
export const PAYROLL_REJECT_REASON_MAX_LENGTH = 1000;
/** QT-44.2 f: a PDF or an image, 20 MB at most. */
export const BANK_DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;
/** Đ2h: what the name of a bank document ends in, and the content each stands for. */
export const BANK_DOCUMENT_TYPE_BY_EXTENSION: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

/**
 * 2b (QT-44.2 i): why the owner of a record cannot send a request, as "Nhân viên" explains it in
 * grey under the payroll account.
 */
export const EPayrollRequestHint = {
  /** A working record no account is linked to. */
  NotLinked: 'NOT_LINKED',
  /** A resigned record with no account that can sign in: none linked, or a locked one. */
  ResignedNoLogin: 'RESIGNED_NO_LOGIN',
} as const;

export type EPayrollRequestHint = (typeof EPayrollRequestHint)[keyof typeof EPayrollRequestHint];

/** The pending request as a record shows it (Đ1a, QT-44.6 c). */
export interface IPayrollRequestSummary {
  id: string;
  kind: EPayrollRequestKind;
  submittedAt: string;
  submittedBy: string;
  /**
   * `null`: sent before TASK-1353 for a chief accountant to approve; the substitute of QT-44.9 c
   * decides it.
   */
  confirmerRole: EPayrollConfirmerRole | null;
}

/** One row of the requests of a record (step Đ5, Bảng 3.8). Numbers are masked. */
export interface IPayrollRequestRow {
  id: string;
  kind: EPayrollRequestKind;
  submittedAt: string;
  submittedBy: string;
  newBank: ICodedRef | null;
  newAccountNo: string | null;
  status: EPayrollRequestStatus;
  decidedBy: string | null;
  decidedAt: string | null;
  rejectReason: string | null;
  documentName: string | null;
  /** "Mở" shows: the caller is one of the people of QT-44.2 g and the document is still kept. */
  canOpenDocument: boolean;
  /** "Thiếu tệp": it was sent without a bank document (QT-44.2 f). */
  isMissingFile: boolean;
}

/** `GET /employees/:id/payroll-requests` and `GET /me/payroll-requests`: the filters of Bảng 3.8. */
export interface IPayrollRequestFilter {
  /** Every state when left out. */
  status?: EPayrollRequestStatus;
  /** `true`: only the requests labelled "Thiếu tệp". */
  isMissingFile?: boolean;
}

/**
 * Body of `POST /me/payroll-requests` (the password goes in `x-confirm-password`) and of
 * `POST /me/payroll-requests/checks`, which answers the same refusals and warnings and writes
 * nothing, so the password is asked for once, last (sending, step 2).
 */
export interface ISubmitPayrollRequestInput {
  /** A record linked to the caller's own account (QT-44.2 a), at any company. */
  employeeId: string;
  kind: EPayrollRequestKind;
  /** `null` for a removal, required otherwise. */
  bankId: string | null;
  accountNo: string | null;
  holder: string | null;
  reason: string;
  /**
   * `storedFileId` of what `POST /me/payroll-documents` answered; `null` without a bank document,
   * which marks the request "Thiếu tệp" (Đ2h).
   */
  documentId: string | null;
  acknowledged: EEmployeeWarning[];
}

/** The company of the record. While it is inactive nobody decides or withdraws (QT-16.2 b). */
export interface IPendingApprovalCompany extends ICodedRef {
  isActive: boolean;
}

/** One row of "Đề nghị chờ tôi duyệt" (Bảng 3.8). */
export interface IPendingApprovalRow {
  id: string;
  kind: EPayrollRequestKind;
  company: IPendingApprovalCompany;
  employee: IEmployeeRef;
  submittedBy: string;
  submittedAt: string;
  /** Calendar days since it was sent. */
  daysWaiting: number;
  /** "Thiếu tệp" (QT-44.2 f). */
  isMissingFile: boolean;
}

/** An account in the approval dialog. */
export interface IPayrollAccountView {
  bank: ICodedRef;
  accountNo: string;
  holder: string;
}

/**
 * `GET /payroll-requests/:id`: the confirmation dialog, only for a valid confirmer (D1a). The account in
 * use is masked; the new one is in full (QT-21a e). Opening it is logged.
 */
export interface IPayrollApproval {
  id: string;
  kind: EPayrollRequestKind;
  status: EPayrollRequestStatus;
  company: ICodedRef;
  employee: IEmployeeRef;
  current: IPayrollAccountView | null;
  proposed: IPayrollAccountView | null;
  reason: string | null;
  submittedBy: string;
  submittedAt: string;
  /** Empty without a bank document. */
  documentName: string;
  /** "Thiếu tệp" (QT-44.7a a): it may be confirmed all the same. */
  isMissingFile: boolean;
  /** The new number is the payroll account of a record of another person (QT-44.7b a). */
  inUseBy: { code: string; companyName: string } | null;
  /** When the account linked to the record was last changed or removed, in 90 days (QT-44.7b f). */
  linkChangedAt: string | null;
  /** When someone else last changed the sender's email, in the 90 days before (QT-44.7b e). */
  senderEmailChangedAt: string | null;
  /** D3g (QT-44.9 f): the account of the record's owner is locked, so only "Từ chối" is left. */
  isOwnerLocked: boolean;
}

/** Body of `POST /payroll-requests/:id/reject`. */
export interface IRejectPayrollRequestInput {
  reason: string;
}

/** Who confirms the request just sent, as the sentence "Đã gửi" names them (Bảng 3.6, Đ2d). */
export interface IPayrollConfirmer {
  role: EPayrollConfirmerRole;
  /** The company the role is held at. */
  companyName: string;
  /** The role is held at another company than the record's: the sentence adds "của Hoàn Long". */
  isOtherCompany: boolean;
}

/** The answer of `POST /me/payroll-requests`. */
export interface ISubmittedPayrollRequest {
  request: IPayrollRequestSummary;
  /** `null`: nobody may confirm for now (QT-44.5 h); the request waits all the same. */
  confirmer: IPayrollConfirmer | null;
}
