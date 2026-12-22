import { ICodedRef } from './partner';

/**
 * FIN-21 UC 4.9: a change that takes effect only once a CEO confirms it (FIN-02 QT-83). The values
 * match the Prisma enums `ApprovalRequestKind` and `ApprovalRequestStatus`.
 */

/** Bảng 4.9: the kinds of change. Release 0 story 3 handles the four of a cash source. */
export const EApprovalRequestKind = {
  CashSourceCreate: 'CASH_SOURCE_CREATE',
  CashSourceCustodianChange: 'CASH_SOURCE_CUSTODIAN_CHANGE',
  CashSourceDeactivate: 'CASH_SOURCE_DEACTIVATE',
  CashSourceReactivate: 'CASH_SOURCE_REACTIVATE',
  ControlSettingChange: 'CONTROL_SETTING_CHANGE',
  PeriodReopen: 'PERIOD_REOPEN',
  FsIssueDateChange: 'FS_ISSUE_DATE_CHANGE',
} as const;

export type EApprovalRequestKind = (typeof EApprovalRequestKind)[keyof typeof EApprovalRequestKind];

/** Bảng 4.9c. */
export const EApprovalRequestStatus = {
  Pending: 'PENDING',
  Approved: 'APPROVED',
  Rejected: 'REJECTED',
  Withdrawn: 'WITHDRAWN',
  Expired: 'EXPIRED',
} as const;

export type EApprovalRequestStatus =
  (typeof EApprovalRequestStatus)[keyof typeof EApprovalRequestStatus];

/** What a request points at: the table its target lives in. */
export const EApprovalTargetType = {
  CashSource: 'CASH_SOURCE',
  /** Key `<companyId>:<setting key>`. */
  ControlSetting: 'CONTROL_SETTING',
  /** FIN-02 UC 4.4 4a: key, the id of the period to reopen. */
  AccountingPeriod: 'ACCOUNTING_PERIOD',
  /** FIN-02 UC 4.3 3c: key, the id of the year whose issue date or statements file changes. */
  FiscalYear: 'FISCAL_YEAR',
} as const;

export type EApprovalTargetType = (typeof EApprovalTargetType)[keyof typeof EApprovalTargetType];

/**
 * FIN-21 4.9 1d, MSG-CHUNG-09: what was refused on a record that waits for the CEO ("sửa", "xóa",
 * "đổi trạng thái"), third of the `mentions` of `APPROVAL_TARGET_LOCKED`.
 */
export const EApprovalBlockedAction = {
  Update: 'UPDATE',
  Delete: 'DELETE',
  ChangeStatus: 'CHANGE_STATUS',
} as const;

export type EApprovalBlockedAction =
  (typeof EApprovalBlockedAction)[keyof typeof EApprovalBlockedAction];

/** FIN-21 4.9 bước 2: the reason typed in the send dialog. */
export const APPROVAL_REASON_MAX_LENGTH = 500;

/** A field of the change, with its value before and after (Bảng 4.9b row 4). */
export interface IApprovalChange {
  field: string;
  before: string | null;
  after: string | null;
}

/** A file given as grounds (Bảng 4.9b row 9). */
export interface IApprovalEvidenceFile {
  id: string;
  fileName: string;
}

/** What the viewer may do on a request (FIN-21 4.9 bước 4, 4a, 6c, 6e). */
export interface IApprovalViewerRights {
  canDecide: boolean;
  canWithdraw: boolean;
}

/** A row of "Xác nhận của Tổng giám đốc" and its detail (Bảng 4.9b). */
export interface IApprovalRequest {
  id: string;
  company: ICodedRef | null;
  kind: EApprovalRequestKind;
  targetType: EApprovalTargetType;
  /** The record's code to show, e.g. VCB-HL; it may be gone once a creation was refused. */
  targetLabel: string;
  /** Where "Mở bản ghi đích" leads; `null` when the record is not there any more. */
  targetId: string | null;
  changes: IApprovalChange[];
  reason: string | null;
  evidenceFiles: IApprovalEvidenceFile[];
  requester: { id: string; fullName: string };
  requestedAt: string;
  status: EApprovalRequestStatus;
  decidedBy: { id: string; fullName: string } | null;
  decidedAt: string | null;
  decisionNote: string | null;
  /** The company of the request is inactive: nobody acts on it (6e). */
  isCompanyInactive: boolean;
  rights: IApprovalViewerRights;
}

/** What the send dialog posts with each change that waits for the CEO. */
export interface IApprovalSendInput {
  reason: string;
  evidenceFileIds?: string[];
}

export interface IApprovalDecisionInput {
  /** Required when rejecting (QT-37.5). */
  note?: string;
}
