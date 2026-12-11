/**
 * FIN-01 UC 4.8, sequence diagram 9: nobody types a payroll account straight into a record. HR
 * sends a request with the bank document, another person approves it (QT-44.2, QT-44.5).
 */
import type { ICodedRef } from './partner';
import type { EEmployeeWarning, IEmployeeRef } from './employee';
import type { ECompanyRole } from './permission';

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

/** Fixed when the request is sent, never changed (QT-44.5 e). */
export type TPayrollApproverRole = typeof ECompanyRole.ChiefAccountant | typeof ECompanyRole.Ceo;

// FIN-01 QT-44.1, Bảng 4.8b.
export const BANK_ACCOUNT_NO_PATTERN = /^\d{6,20}$/;
export const BANK_ACCOUNT_HOLDER_MAX_LENGTH = 255;
export const PAYROLL_REQUEST_REASON_MAX_LENGTH = 500;
/** QT-44.2 f: a PDF or an image, 20 MB at most. */
export const BANK_DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;
export const BANK_DOCUMENT_CONTENT_TYPES: readonly string[] = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/heic',
  'image/webp',
];

/** The pending request as a record shows it (Đ1a, QT-44.6 c). */
export interface IPayrollRequestSummary {
  id: string;
  kind: EPayrollRequestKind;
  submittedAt: string;
  submittedBy: string;
  approverRole: TPayrollApproverRole;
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
}

/** Body of `POST /employees/:id/payroll-requests`; the password goes in `x-confirm-password`. */
export interface ISubmitPayrollRequestInput {
  kind: EPayrollRequestKind;
  /** `null` for a removal, required otherwise. */
  bankId: string | null;
  accountNo: string | null;
  holder: string | null;
  reason: string;
  /** The id `POST /employee-documents` answered. */
  documentId: string;
  acknowledged: EEmployeeWarning[];
}

/** One row of "Đề nghị chờ tôi duyệt" (Bảng 3.8). */
export interface IPendingApprovalRow {
  id: string;
  kind: EPayrollRequestKind;
  company: ICodedRef;
  employee: IEmployeeRef;
  submittedBy: string;
  submittedAt: string;
  /** Calendar days since it was sent. */
  daysWaiting: number;
}

/** An account in the approval dialog. */
export interface IPayrollAccountView {
  bank: ICodedRef;
  accountNo: string;
  holder: string;
}

/**
 * `GET /payroll-requests/:id`: the approval dialog, only for a valid approver (D1a). The account in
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
  documentName: string;
  /** The new number is another record's payroll account (QT-44.7b a). `null` otherwise. */
  inUseBy: string | null;
}

/** Body of `POST /payroll-requests/:id/reject`. */
export interface IRejectPayrollRequestInput {
  reason: string;
}

/** The answer of `POST /employees/:id/payroll-requests`. */
export interface ISubmittedPayrollRequest {
  request: IPayrollRequestSummary;
  /** Đ2d: nobody else could approve, so the director does. */
  isApproverFallback: boolean;
}
