import { EAuditModule } from './audit-log';

/** The twelve actions of FIN-01 QT-29 b, one column of the matrix each, and `Unpost` of before. */
export const EPermissionAction = {
  View: 'view',
  Create: 'create',
  Update: 'update',
  Delete: 'delete',
  Export: 'export',
  Post: 'post',
  /** FIN-13 QT-61: "Sửa, hủy bút toán đã ghi sổ". */
  AmendPosted: 'amend_posted',
  /**
   * No cell has it any more: `AmendPosted` took its place. It stays here while `role_permissions`
   * still holds `FIN-13.unpost`, which the release after this one deletes.
   */
  Unpost: 'unpost',
  LockPeriod: 'lock_period',
  Reopen: 'reopen',
  /** No row has a cell for it (QT-29 c): what a director confirms goes by the role. */
  Approve: 'approve',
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
    EPermissionAction.AmendPosted,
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

/** FIN-01 NFR 11: a page the user opens, and the cell it needs. */
export interface IScreenCheckInput {
  module: EAuditModule;
  action: EPermissionAction;
  /** The address of the page without its query, as the rejected line records it. */
  path: string;
}

export const SCREEN_PATH_MAX_LENGTH = 512;

/** A page's address as `IScreenCheckInput` takes it: from the root, no query or fragment. */
export const SCREEN_PATH_PATTERN = /^\/[^?#\s]*$/;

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

/** The nine fixed roles a user can hold at a company (FIN-01 QT-24). */
export const ECompanyRole = {
  Requester: 'REQUESTER',
  Accountant: 'ACCOUNTANT',
  ChiefAccountant: 'CHIEF_ACCOUNTANT',
  Manager: 'MANAGER',
  Ceo: 'CEO',
  CompanyAdmin: 'COMPANY_ADMIN',
  ReportViewer: 'REPORT_VIEWER',
  Cashier: 'CASHIER',
  Hr: 'HR',
} as const;

export type ECompanyRole = (typeof ECompanyRole)[keyof typeof ECompanyRole];

type TRoleCells = Partial<Record<EAuditModule, readonly EPermissionAction[]>>;

const { View, Update, Delete, Export, Post, AmendPosted, LockPeriod, Reopen } = EPermissionAction;
const VIEW_ONLY = [View] as const;

const ACCOUNTANT_CELLS = {
  [EAuditModule.Fin01Hr]: VIEW_ONLY,
  [EAuditModule.Fin02]: [...CRUD, LockPeriod, Export],
  [EAuditModule.Fin03]: [...CRUD, Export],
  [EAuditModule.Fin04]: VIEW_ONLY,
  [EAuditModule.Fin13]: [...CRUD, Post, AmendPosted],
  [EAuditModule.Fin21]: VIEW_ONLY,
} satisfies TRoleCells;

/**
 * The cells switched on when Finny is set up: FIN-01 Bảng 4.11c, rows of Release 0. Only the
 * setup reads this; afterwards the matrix in the database is what counts.
 */
export const DEFAULT_ROLE_PERMISSIONS: Readonly<Record<ECompanyRole, TRoleCells>> = {
  [ECompanyRole.Requester]: {
    [EAuditModule.Fin02]: VIEW_ONLY,
    [EAuditModule.Fin03]: VIEW_ONLY,
  },
  [ECompanyRole.Accountant]: ACCOUNTANT_CELLS,
  [ECompanyRole.ChiefAccountant]: {
    ...ACCOUNTANT_CELLS,
    [EAuditModule.Fin02]: [
      ...ACCOUNTANT_CELLS[EAuditModule.Fin02],
      Reopen,
      EPermissionAction.ChangePolicy,
    ],
    [EAuditModule.Fin13]: [
      ...ACCOUNTANT_CELLS[EAuditModule.Fin13],
      EPermissionAction.ConfirmDifference,
    ],
    [EAuditModule.Fin21]: [View, Update, Delete, Export],
  },
  [ECompanyRole.Manager]: {
    [EAuditModule.Fin02]: VIEW_ONLY,
    [EAuditModule.Fin03]: VIEW_ONLY,
  },
  [ECompanyRole.Ceo]: {
    [EAuditModule.Fin01]: VIEW_ONLY,
    [EAuditModule.Fin01Hr]: VIEW_ONLY,
    [EAuditModule.Fin02]: [View, Reopen],
    [EAuditModule.Fin03]: VIEW_ONLY,
    [EAuditModule.Fin04]: VIEW_ONLY,
    [EAuditModule.Fin13]: VIEW_ONLY,
    [EAuditModule.Fin21]: VIEW_ONLY,
  },
  [ECompanyRole.CompanyAdmin]: {
    [EAuditModule.Fin01]: CRUD,
    [EAuditModule.Fin01Hr]: VIEW_ONLY,
    [EAuditModule.Fin04]: CRUD,
  },
  [ECompanyRole.ReportViewer]: {
    [EAuditModule.Fin02]: VIEW_ONLY,
    [EAuditModule.Fin03]: VIEW_ONLY,
    [EAuditModule.Fin13]: VIEW_ONLY,
  },
  [ECompanyRole.Cashier]: {},
  [ECompanyRole.Hr]: {
    [EAuditModule.Fin01Hr]: CRUD,
  },
};
