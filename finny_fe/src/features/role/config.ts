import { EAuditModule, EPermissionAction } from '@finny/shared';

/** On the address of the account page: opens it at "Vai trò theo pháp nhân" (FIN-01 UC 4.4 step 6). */
export const COMPANY_ROLES_HASH = '#company-roles';

/** Rows of the matrix, in the order of Bảng 4.11d. */
export const MATRIX_MODULES: readonly EAuditModule[] = [
  EAuditModule.Fin01,
  EAuditModule.Fin01Hr,
  EAuditModule.Fin02,
  EAuditModule.Fin03,
  EAuditModule.Fin04,
  EAuditModule.Fin13,
  EAuditModule.Fin21,
];

/**
 * Columns of the matrix: the order of Figma 736:299744, then the actions it leaves for later
 * that already have cells in Release 0.
 */
export const MATRIX_ACTIONS: readonly EPermissionAction[] = [
  EPermissionAction.View,
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Delete,
  EPermissionAction.Post,
  EPermissionAction.AmendPosted,
  EPermissionAction.Reopen,
  EPermissionAction.Export,
  EPermissionAction.LockPeriod,
  EPermissionAction.ChangePolicy,
  EPermissionAction.ConfirmDifference,
];
