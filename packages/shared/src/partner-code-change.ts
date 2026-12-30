/**
 * FIN-03 UC 4.10: a partner's code changes only through a request ("yêu cầu đổi mã"). The chief
 * accountant, then the CEO, of the submitter's working company approve it in turn (QT-24.2); a
 * step whose role the submitter holds there is skipped (QT-24.3). The partner takes the new code
 * once the last step needed is approved (QT-25).
 */
import { ECompanyRole } from './permission';

import type { EPartnerCodeChangeStatus, ICodedRef } from './partner';
import type { IUserRef } from './user';

/** QT-38. */
export const PARTNER_CODE_CHANGE_REASON_MAX_LENGTH = 1000;
/** QT-38. */
export const PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH = 1000;

/** The roles of the two steps, in their order (QT-24.2 b). */
export const PARTNER_CODE_CHANGE_STEP_ROLES = [
  ECompanyRole.ChiefAccountant,
  ECompanyRole.Ceo,
] as const;

export type TPartnerCodeChangeStepRole = (typeof PARTNER_CODE_CHANGE_STEP_ROLES)[number];

export const EPartnerCodeChangeStepStatus = {
  /** The step does not run: `skipReason` says why. */
  Skipped: 'SKIPPED',
  /** It is the step's turn. */
  Waiting: 'WAITING',
  /** "Chưa tới lượt": the step before it still waits. */
  Upcoming: 'UPCOMING',
  Approved: 'APPROVED',
  Rejected: 'REJECTED',
  /**
   * The request closed before the step was decided: it was withdrawn, rejected at the step before,
   * or rejected because the partner was merged.
   */
  Undecided: 'UNDECIDED',
} as const;

export type EPartnerCodeChangeStepStatus =
  (typeof EPartnerCodeChangeStepStatus)[keyof typeof EPartnerCodeChangeStepStatus];

export const EPartnerCodeChangeSkipReason = {
  /** The submitter held the step's role at the request's company (QT-24.3 a, b). */
  SubmitterHoldsRole: 'SUBMITTER_HOLDS_ROLE',
  /** Nobody active at the company held the chief accountant role, the submitter aside (QT-24.2 e). */
  NoOtherHolder: 'NO_OTHER_HOLDER',
  /** The chief accountant step was reminded twice and nobody decided (QT-24.2 e). */
  RemindedTwice: 'REMINDED_TWICE',
} as const;

export type EPartnerCodeChangeSkipReason =
  (typeof EPartnerCodeChangeSkipReason)[keyof typeof EPartnerCodeChangeSkipReason];

/** The request's company. While it is inactive nobody decides or withdraws (UC 4.10 4f). */
export interface IPartnerCodeChangeCompany extends ICodedRef {
  isActive: boolean;
}

/** One row of the "Các bước duyệt" table. */
export interface IPartnerCodeChangeStep {
  role: TPartnerCodeChangeStepRole;
  /**
   * The company whose holders of `role` decide: the request's company, or for the CEO step the
   * company it passed to when nobody of the request's company could decide it, except the submitter
   * or whoever approved the step before (QT-24.2 b, d, QT-24.3 e).
   */
  company: ICodedRef;
  status: EPartnerCodeChangeStepStatus;
  /** Set exactly when `status` is `SKIPPED`. */
  skipReason: EPartnerCodeChangeSkipReason | null;
  /** Set exactly when `status` is `APPROVED` or `REJECTED`, as `decidedAt`. */
  decidedBy: IUserRef | null;
  decidedAt: string | null;
  /** Set exactly when `status` is `REJECTED`. */
  rejectReason: string | null;
}

/** What the caller may do with the request now. The server checks again on each command. */
export interface IPartnerCodeChangeViewer {
  /** The caller sent the request, it waits, and its company is active (QT-24.1 c). */
  canWithdraw: boolean;
  /**
   * The step the caller may approve or reject now, or `null`. The submitter, and whoever approved
   * the chief accountant step, decide the CEO step only when nobody else can (QT-24.2 d, QT-24.3 e).
   */
  decidableRole: TPartnerCodeChangeStepRole | null;
  /**
   * The CEO step waits for another CEO: the caller would decide it, had they not approved the chief
   * accountant step (QT-24.2 d). The page says so to them (UC 4.10 4d).
   */
  isKeptOffCeoStep: boolean;
}

/** A code change request, as its page shows it (design 4.10). */
export interface IPartnerCodeChange {
  id: string;
  /** The partner, with the code it carries now: the new one once the request is approved. */
  partner: ICodedRef;
  oldCode: string;
  newCode: string;
  reason: string;
  status: EPartnerCodeChangeStatus;
  /** The submitter's working company when sending the request (QT-24.2 a). */
  company: IPartnerCodeChangeCompany;
  submittedBy: IUserRef;
  /** The submitter's roles at the company when sending: "Người gửi" shows them. */
  submitterRoles: ECompanyRole[];
  submittedAt: string;
  /** When the request left `PENDING`. */
  closedAt: string | null;
  /** Always both steps, the chief accountant's first. */
  steps: IPartnerCodeChangeStep[];
  /**
   * Set when the request was rejected because the partner was merged, nobody rejecting it: "Đối
   * tác đã gộp vào DT00125" (QT-13.6 a).
   */
  mergedInto: ICodedRef | null;
  /**
   * The partner was deleted: a request waiting was rejected then, nobody rejecting it, "Đối tác đã
   * bị xóa" (QT-12 c). The partner keeps its code and name here; its page no longer opens.
   */
  isPartnerDeleted: boolean;
  /**
   * Empty until the request is approved; then the companies whose MISA needs the new code too
   * (QT-25 d), for "Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200". The screen
   * shows that once, to the approver of the last step, right after approving.
   */
  misaCompanies: ICodedRef[];
  viewer: IPartnerCodeChangeViewer;
}

/** The body of `POST /partners/:id/code-changes`. */
export interface ICreatePartnerCodeChangeInput {
  /** A partner code (`normalizePartnerCode`), other than the partner's current one. */
  newCode: string;
  reason: string;
}

/**
 * The body of `POST /partner-code-changes/:id/approve`. `role` is the step the caller saw: when
 * another step waits by then, the server answers `PARTNER_CODE_CHANGE_DECIDED`.
 */
export interface IApprovePartnerCodeChangeInput {
  role: TPartnerCodeChangeStepRole;
}

/** The body of `POST /partner-code-changes/:id/reject`; `role` as for approving. */
export interface IRejectPartnerCodeChangeInput {
  role: TPartnerCodeChangeStepRole;
  reason: string;
}

/**
 * `GET /partner-code-changes/preview`: the steps a request of the caller would go through at their
 * working company, for the text of the send dialog. A step whose `skipReason` is `null` would run.
 */
export interface IPartnerCodeChangePreview {
  company: IPartnerCodeChangeCompany;
  steps: Pick<IPartnerCodeChangeStep, 'role' | 'company' | 'skipReason'>[];
}

/**
 * The page of a request in the web application, which notices link to (QT-24.4 c). It follows the
 * router of finny_fe: `catalogs/partners/code-changes/:changeId`.
 */
export const partnerCodeChangePagePath = (changeId: string): string =>
  `/catalogs/partners/code-changes/${encodeURIComponent(changeId)}`;
