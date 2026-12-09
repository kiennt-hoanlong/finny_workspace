import { EAuditModule } from './audit-log';

// Approve and View own salary, the other two of the thirteen actions of FIN-01 QT-29, have no
// cell in Release 0: they are added with the first module that has one.
export const EPermissionAction = {
  View: 'view',
  Create: 'create',
  Update: 'update',
  Delete: 'delete',
  Export: 'export',
  Post: 'post',
  Unpost: 'unpost',
  LockPeriod: 'lock_period',
  Reopen: 'reopen',
  ChangePolicy: 'change_policy',
  ConfirmDifference: 'confirm_difference',
} as const;

export type EPermissionAction = (typeof EPermissionAction)[keyof typeof EPermissionAction];

const CRUD = [
  EPermissionAction.View,
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Delete,
] as const;

/**
 * The cells that exist in the permission matrix: FIN-01 Bảng 4.11d, rows of Release 0. A module of
 * a later release adds its row here when it ships; the backend syncs this list into the database.
 */
export const PERMISSION_CATALOGUE: Readonly<Record<EAuditModule, readonly EPermissionAction[]>> = {
  [EAuditModule.Fin01]: CRUD,
  [EAuditModule.Fin01Hr]: CRUD,
  [EAuditModule.Fin02]: [
    ...CRUD,
    EPermissionAction.LockPeriod,
    EPermissionAction.Reopen,
    EPermissionAction.ChangePolicy,
    EPermissionAction.Export,
  ],
  [EAuditModule.Fin03]: [...CRUD, EPermissionAction.Export],
  [EAuditModule.Fin04]: CRUD,
  [EAuditModule.Fin13]: [
    ...CRUD,
    EPermissionAction.Post,
    EPermissionAction.Unpost,
    EPermissionAction.Reopen,
    EPermissionAction.ConfirmDifference,
  ],
  [EAuditModule.Fin21]: [...CRUD, EPermissionAction.Export],
};

export type TPermissionCode = `${EAuditModule}.${EPermissionAction}`;

export const composePermissionCode = (
  module: EAuditModule,
  action: EPermissionAction,
): TPermissionCode => `${module}.${action}`;

/** Any action on a module also needs its View cell (FIN-01 QT-30 a). */
export const hasPermission = (
  held: readonly string[],
  module: EAuditModule,
  action: EPermissionAction,
): boolean =>
  held.includes(composePermissionCode(module, action)) &&
  held.includes(composePermissionCode(module, EPermissionAction.View));

export const WORKING_COMPANY_HEADER = 'x-company-id';

export const CONFIRM_PASSWORD_HEADER = 'x-confirm-password';

/** A header value is Latin-1 only, and a password may hold any character. */
export const encodeConfirmPassword = (password: string): string => encodeURIComponent(password);

export const decodeConfirmPassword = (value: string | undefined): string | undefined => {
  if (value === undefined) {
    return undefined;
  }
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
};
