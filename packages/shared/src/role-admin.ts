import { EAuditModule } from './audit-log';
import type { IRoleConflict } from './role-conflict';
import {
  composePermissionCode,
  ECompanyRole,
  EPermissionAction,
  PERMISSION_CATALOGUE,
} from './permission';

/**
 * The seven roles whose assignment, removal or account changes are told to the directors at once
 * (FIN-01 QT-46.1 b). Assigning or removing one of them asks for the caller's password (QT-03b).
 */
export const IMMEDIATE_NOTICE_ROLES: readonly ECompanyRole[] = [
  ECompanyRole.Ceo,
  ECompanyRole.CompanyAdmin,
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
  ECompanyRole.Hr,
  ECompanyRole.ReportViewer,
  ECompanyRole.Cashier,
];

export const isImmediateNoticeRole = (role: ECompanyRole): boolean =>
  IMMEDIATE_NOTICE_ROLES.includes(role);

/** The names the roles were seeded with: a notice quotes them after a renamed role (QT-24 d). */
export const ROLE_ORIGINAL_NAMES: Readonly<Record<ECompanyRole, string>> = {
  [ECompanyRole.Requester]: 'Người lập phiếu',
  [ECompanyRole.Accountant]: 'Kế toán',
  [ECompanyRole.ChiefAccountant]: 'Kế toán trưởng',
  [ECompanyRole.Manager]: 'Quản lý',
  [ECompanyRole.Ceo]: 'Tổng giám đốc',
  [ECompanyRole.CompanyAdmin]: 'Quản trị',
  [ECompanyRole.ReportViewer]: 'Xem báo cáo',
  [ECompanyRole.Cashier]: 'Thủ quỹ',
  [ECompanyRole.Hr]: 'Nhân sự',
};

/**
 * What each role is for, the "Dành cho" column of FIN-01 Bảng 4.11: the description a role has
 * until an administrator changes it. The migration `fin01_role_descriptions` writes the same.
 */
export const ROLE_SEEDED_DESCRIPTIONS: Readonly<Record<ECompanyRole, string>> = {
  [ECompanyRole.Requester]: 'Người lập phiếu đề nghị thu, chi',
  [ECompanyRole.Accountant]: 'Người làm kế toán',
  [ECompanyRole.ChiefAccountant]: 'Người đứng đầu bộ phận kế toán',
  [ECompanyRole.Manager]: 'Quản lý cấp phòng ban',
  [ECompanyRole.Ceo]: 'Người điều hành pháp nhân',
  [ECompanyRole.CompanyAdmin]: 'Người quản lý tài khoản người dùng và phân quyền',
  [ECompanyRole.ReportViewer]: 'Người chỉ xem số liệu',
  [ECompanyRole.Cashier]: 'Người giữ quỹ tiền mặt',
  [ECompanyRole.Hr]: 'Người lo hồ sơ nhân viên',
};

/** The display name, followed by the original one in brackets when they differ (QT-24 d). */
export const composeRoleNoticeName = (role: ECompanyRole, displayName: string): string =>
  displayName === ROLE_ORIGINAL_NAMES[role]
    ? displayName
    : `${displayName} (${ROLE_ORIGINAL_NAMES[role]})`;

/** Which line of Bảng 3.1a holds a cell, and so which sentence explains it (UC 4.11, 4b to 4g). */
export const EHardLock = {
  /** QT-31.1, 4b: the administrator role has no cell outside FIN-01, FIN-01-HR, FIN-04. */
  AdministratorNoAccounting: 'ADMINISTRATOR_NO_ACCOUNTING',
  /** QT-31.2, 4c: posting, amending what is posted and closing a period belong to the accountant roles. */
  PostingAccountantsOnly: 'POSTING_ACCOUNTANTS_ONLY',
  /** QT-31.3, 4d: only the administrator role writes in FIN-01. */
  UserAdministrationAdministratorOnly: 'USER_ADMINISTRATION_ADMINISTRATOR_ONLY',
  /** QT-31.4 a, 4e: the administrator always reaches the administration screens. */
  AdministratorAlwaysOn: 'ADMINISTRATOR_ALWAYS_ON',
  /** QT-31.4 b, 4e: the director always sees the review, the books and the log. */
  DirectorAlwaysOn: 'DIRECTOR_ALWAYS_ON',
  /** QT-31.6, 4g: the administrator role never writes departments or employee records. */
  AdministratorNoHrWrite: 'ADMINISTRATOR_NO_HR_WRITE',
} as const;

export type EHardLock = (typeof EHardLock)[keyof typeof EHardLock];

export interface IHardLock {
  lock: EHardLock;
  /** The value the cell is held at. */
  isOn: boolean;
}

const WRITES: readonly EPermissionAction[] = [
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Delete,
];

const ADMINISTRATOR_MODULES: readonly EAuditModule[] = [
  EAuditModule.Fin01,
  EAuditModule.Fin01Hr,
  EAuditModule.Fin04,
];

const ACCOUNTANT_ROLES: readonly ECompanyRole[] = [
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
];

const isPostingCell = (module: EAuditModule, action: EPermissionAction): boolean =>
  (module === EAuditModule.Fin13 &&
    (action === EPermissionAction.Post || action === EPermissionAction.AmendPosted)) ||
  (module === EAuditModule.Fin02 && action === EPermissionAction.LockPeriod);

const DIRECTOR_VIEW_MODULES: readonly EAuditModule[] = [
  EAuditModule.Fin01,
  EAuditModule.Fin13,
  EAuditModule.Fin21,
];

/** The hard lock of one cell of a role (FIN-01 Bảng 3.1a, lines 1, 2, 4, 5, 7), if any. */
export const findHardLock = (
  role: ECompanyRole,
  module: EAuditModule,
  action: EPermissionAction,
): IHardLock | null => {
  const isAdministrator = role === ECompanyRole.CompanyAdmin;
  if (isAdministrator && !ADMINISTRATOR_MODULES.includes(module)) {
    return { lock: EHardLock.AdministratorNoAccounting, isOn: false };
  }
  if (
    isAdministrator &&
    module === EAuditModule.Fin01 &&
    (action === EPermissionAction.View || action === EPermissionAction.Update)
  ) {
    return { lock: EHardLock.AdministratorAlwaysOn, isOn: true };
  }
  if (isAdministrator && module === EAuditModule.Fin01Hr && WRITES.includes(action)) {
    return { lock: EHardLock.AdministratorNoHrWrite, isOn: false };
  }
  if (!isAdministrator && module === EAuditModule.Fin01 && WRITES.includes(action)) {
    return { lock: EHardLock.UserAdministrationAdministratorOnly, isOn: false };
  }
  if (isPostingCell(module, action) && !ACCOUNTANT_ROLES.includes(role)) {
    return { lock: EHardLock.PostingAccountantsOnly, isOn: false };
  }
  if (
    role === ECompanyRole.Ceo &&
    DIRECTOR_VIEW_MODULES.includes(module) &&
    action === EPermissionAction.View
  ) {
    return { lock: EHardLock.DirectorAlwaysOn, isOn: true };
  }
  return null;
};

/**
 * Rows where switching a cell on for a role the administrator holds is refused (QT-40 e, 4f):
 * the modules with accounting figures (QT-31.5 b) and the writes of FIN-03 (QT-31.5 c).
 */
const ACCOUNTING_MODULES: readonly EAuditModule[] = [
  EAuditModule.Fin02,
  EAuditModule.Fin13,
  EAuditModule.Fin21,
];

export const isRefusedOnOwnRole = (module: EAuditModule, action: EPermissionAction): boolean =>
  ACCOUNTING_MODULES.includes(module) || (module === EAuditModule.Fin03 && WRITES.includes(action));

/**
 * Someone who holds the administrator role at any company uses none of those cells, at any company,
 * even with another role that holds them (QT-31.5). The cells their session lists leave them out, so
 * the pages close and hide what the server refuses.
 */
export const withoutAdministratorRefusals = (held: readonly string[]): string[] => {
  const refused = new Set<string>(
    Object.values(EAuditModule).flatMap((module) =>
      Object.values(EPermissionAction)
        .filter((action) => isRefusedOnOwnRole(module, action))
        .map((action) => composePermissionCode(module, action)),
    ),
  );
  return held.filter((code) => !refused.has(code));
};

/**
 * Rows whose cells switched on are told to every director at once (QT-40 d, Bảng 3.3a). FIN-07
 * joins in Release 3, FIN-10 in Release 1.
 */
export const IMMEDIATE_NOTICE_MODULES: readonly EAuditModule[] = [
  EAuditModule.Fin02,
  EAuditModule.Fin03,
  EAuditModule.Fin13,
  EAuditModule.Fin21,
];

export const hasCell = (module: EAuditModule, action: EPermissionAction): boolean =>
  PERMISSION_CATALOGUE[module].includes(action);

/** One cell of the matrix of a role, as the screen shows it. */
export interface IRoleMatrixCell {
  module: EAuditModule;
  action: EPermissionAction;
  isOn: boolean;
  hardLock: EHardLock | null;
}

/** One of the nine roles in the list of "Vai trò và quyền" (UC 4.11, step 1). */
export interface IRoleSummary {
  role: ECompanyRole;
  name: string;
  description: string | null;
  /** Active holders at the working company; locked accounts are not counted. */
  holderCount: number;
}

export interface IRoleMatrix {
  role: ECompanyRole;
  /** Sent back with a save: a save made from an older matrix is refused. */
  version: number;
  cells: IRoleMatrixCell[];
  /**
   * The caller holds the role at some company: a cell of `isRefusedOnOwnRole` that is off stays off
   * for them (QT-40 e, 4f).
   */
  isHeldByCaller: boolean;
}

export interface IRoleMatrixPage {
  roles: IRoleSummary[];
  /** Only an administrator at the root company, working at an active one, may save or rename (QT-32). */
  canEdit: boolean;
}

export interface IRoleCellChange {
  module: EAuditModule;
  action: EPermissionAction;
  isOn: boolean;
}

export interface ISaveRoleMatrixInput {
  version: number;
  changes: IRoleCellChange[];
}

/** What a save will do, shown before the password is asked for (UC 4.11, step 5). */
export interface IRoleMatrixPreview {
  switchedOn: IRoleCellChange[];
  switchedOff: IRoleCellChange[];
  /** Active users holding the role at any company, each counted once. */
  affectedUserCount: number;
}

export interface IRoleMatrixSaved {
  switchedOnCount: number;
  switchedOffCount: number;
}

/**
 * The names a role may not take (UC 4.11, S1b), compared ignoring case, in Vietnamese as the app
 * shows them: every item of the side menu, of the administration tabs, of the page "Danh mục" and
 * of the account menu. A test of the frontend holds this list against the words of the app.
 * "Quản trị", the title over the tabs, is no item: it is the original name of a role.
 */
export const MENU_ITEM_NAMES: readonly string[] = [
  // Side menu.
  'Tổng quan',
  'Tiền mặt',
  'Tiền gửi',
  'Mua hàng',
  'Bán hàng',
  'Công cụ dụng cụ',
  'Tài sản cố định',
  'Tiền lương',
  'Thuế',
  'Kế toán',
  'Báo cáo',
  'Danh mục',
  'Hệ thống',
  // Administration tabs.
  'Người dùng',
  'Pháp nhân',
  'Phòng ban',
  'Nhân viên',
  'Vai trò và quyền',
  'Rà soát quyền',
  'Phiên đăng nhập',
  'Xác nhận của Tổng giám đốc',
  // "Danh mục".
  'Hệ thống tài khoản',
  'Bảng tra tài khoản MISA cũ',
  'Năm và kỳ',
  'Chính sách kế toán',
  'Loại tiền',
  'Nguồn tiền',
  'Hạng mục chi phí',
  'Dự án',
  'Loại chứng từ',
  'Đánh số chứng từ',
  'Nghiệp vụ mẫu',
  'Tài khoản ngầm định',
  'Chỉ tiêu báo cáo',
  'Nối lưu chuyển tiền',
  'Danh bạ đối tác',
  // Account menu.
  'Hồ sơ của tôi',
  'Đăng xuất',
];

export const ROLE_NAME_MAX_LENGTH = 100;
export const ROLE_DESCRIPTION_MAX_LENGTH = 500;

/** The name and the description of a role as a form read them. */
export interface IRoleReading {
  name: string;
  description: string | null;
}

export interface IUpdateRoleInput extends IRoleReading {
  /**
   * What the form was opened on: a role saved since with something else is refused rather than
   * overwritten (FIN-01 mục 6 dòng 7). Apart from the cells of the matrix, which have their own
   * `version`. A page loaded before this field existed leaves it out: its save goes through.
   */
  expected?: IRoleReading;
}

/** A role on the user page, with what the caller may do with it (UC 4.9, 4.10). */
export interface IAssignedRole {
  role: ECompanyRole;
  name: string;
  assignedByName: string | null;
  assignedAt: string;
  /** The department this manager heads there, for the note of the row. */
  headOfDepartmentNames: string[];
  canRemove: boolean;
}

/** Why a role is greyed out in the "Gán vai trò" dialog (3a, 3b, 3h, 3j). */
export const ERoleOptionBlock = {
  Assigned: 'ASSIGNED',
  ForbiddenPair: 'FORBIDDEN_PAIR',
  Ceo: 'CEO',
  /** The account has no working employee record, which the role needs (QT-45.1 e). */
  EmployeeNotLinked: 'EMPLOYEE_NOT_LINKED',
} as const;

export type ERoleOptionBlock = (typeof ERoleOptionBlock)[keyof typeof ERoleOptionBlock];

export interface IRoleOption {
  role: ECompanyRole;
  name: string;
  block: ERoleOptionBlock | null;
  /**
   * What choosing this role alone meets, counting the roles held at every company; `null` when it is
   * free or greyed out. The dialog adds what the roles chosen with it meet (`findRoleConflict`).
   */
  conflict: IRoleConflict | null;
}

/** Why a company block has no "Gán vai trò" button (3e, 3f, and the missing cell). */
export const EAssignBlock = {
  /** The caller's own page: the button gives way to the grey sentence of 3e. */
  Self: 'SELF',
  UserLocked: 'USER_LOCKED',
  CompanyInactive: 'COMPANY_INACTIVE',
  NoPermission: 'NO_PERMISSION',
} as const;

export type EAssignBlock = (typeof EAssignBlock)[keyof typeof EAssignBlock];

/** One company block of "Vai trò theo pháp nhân" on the user page. */
export interface ICompanyRoles {
  companyId: string;
  companyCode: string;
  companyName: string;
  isCompanyActive: boolean;
  isDualRoleAllowed: boolean;
  roles: IAssignedRole[];
  /** Empty when `assignBlock` is set. */
  options: IRoleOption[];
  assignBlock: EAssignBlock | null;
}

interface IRolesReading {
  /**
   * The roles the person held at the company when the page was read: a save made on others is
   * refused (FIN-01 mục 6 dòng 7). A page loaded before this field existed leaves it out.
   */
  expectedRoles?: ECompanyRole[];
}

export interface IAssignRolesInput extends IRolesReading {
  roles: ECompanyRole[];
  /** The caller answered "Vẫn gán" to the dual-role question (3d, 3g). */
  isDualRoleConfirmed?: boolean;
}

export interface IRemoveRoleInput extends IRolesReading {
  /** The caller answered "Vẫn gỡ" to the department head question (G2d). */
  isDepartmentHeadConfirmed?: boolean;
}
