/** "Loại" of a request waiting for the user (Bảng 3.8), as the URL names it. */
export const EPendingApprovalKind = {
  /** "Đổi tài khoản nhận lương" (FIN-01 UC 4.8). */
  PayrollAccount: 'payroll-account',
  /** "Đổi mã đối tác" (FIN-03 UC 4.10). */
  PartnerCode: 'partner-code',
} as const;

export type TPendingApprovalKind = (typeof EPendingApprovalKind)[keyof typeof EPendingApprovalKind];

export const PENDING_APPROVAL_KINDS = Object.values(EPendingApprovalKind);
