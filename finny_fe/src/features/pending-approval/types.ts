import type { IEmployeeRef } from '@finny/shared';

import type { EPendingApprovalKind, TPendingApprovalKind } from './config';

export interface IApprovalCompany {
  id: string;
  name: string;
  /** While it is not, its requests wait and nobody decides them (FIN-01 QT-16.2). */
  isActive: boolean;
}

interface IPendingApprovalBase {
  id: string;
  company: IApprovalCompany;
  submittedBy: string;
  submittedAt: Date;
  /** Calendar days in Vietnam time since it was sent. */
  daysWaiting: number;
}

export interface IPendingPayrollApproval extends IPendingApprovalBase {
  kind: typeof EPendingApprovalKind.PayrollAccount;
  employee: IEmployeeRef;
  /** Sent without a bank document: "Thiếu tệp" (FIN-01 QT-44.2 f). */
  isMissingFile: boolean;
}

export interface IPendingCodeChange extends IPendingApprovalBase {
  kind: typeof EPendingApprovalKind.PartnerCode;
  oldCode: string;
  newCode: string;
  partnerName: string;
}

/** One row of "Đề nghị chờ tôi duyệt", whichever screen decides it. */
export type TPendingApproval = IPendingPayrollApproval | IPendingCodeChange;

/** What the list narrows to; `null` is "Tất cả". */
export interface IPendingApprovalFilter {
  kind: TPendingApprovalKind | null;
  companyId: string | null;
  /** Only the payroll account requests without a bank document. */
  isMissingFile: boolean;
}

/** A kind whose requests are not on screen because they could not be read. */
export interface IFailedApprovalSource {
  kind: TPendingApprovalKind;
  /** `null` while it is asked for again. */
  error: Error | null;
  retry: () => void;
}
