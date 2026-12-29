import {
  composePermissionCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EControlSettingKey,
  EExpenseItemStatus,
  ELockStatus,
  EPermissionAction,
  findControlSettingDefinition,
  TPermissionCode,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ILastChange } from '../audit-log/audit-log.service';

type TValues = Readonly<Record<string, Prisma.JsonValue | undefined>>;

/** The nine roles in the order of FIN-01 QT-24 a. */
export const ROLES_IN_ORDER: readonly ECompanyRole[] = Object.values(ECompanyRole);

/** What let someone save: a cell of the matrix, or being of these roles, whatever their cells. */
export type TSaveRight = TPermissionCode | readonly ECompanyRole[];

export const CEO_ALONE: TSaveRight = [ECompanyRole.Ceo];

/** A line about the roles of one person at one company. */
export interface IRoleChange {
  companyId: string | null;
  before: Prisma.JsonValue | null;
  after: Prisma.JsonValue | null;
}

const toValues = (value: Prisma.JsonValue | null): TValues =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};

const toRoles = (value: Prisma.JsonValue | undefined): ECompanyRole[] | null =>
  Array.isArray(value) ? ROLES_IN_ORDER.filter((role) => value.includes(role)) : null;

const isModule = (value: string | null): value is EAuditModule =>
  Object.values(EAuditModule).some((module) => module === value);

const CELL_ACTIONS: Partial<Record<string, EPermissionAction>> = {
  [EAuditAction.Create]: EPermissionAction.Create,
  [EAuditAction.Delete]: EPermissionAction.Delete,
  [EAuditAction.ChangePolicy]: EPermissionAction.ChangePolicy,
};

/**
 * What a line "Sửa" needed. "Ngừng dùng", "Dùng lại", "Đóng", "Mở lại" are logged as "Sửa" and need
 * the cell "Xóa"; the first use of an expense item ("Kích hoạt") needs "Sửa". A fiscal year only
 * changes status with a period that is locked or reopened (FIN-02 QT-23).
 */
const findUpdateAction = ({ objectType, before, after }: ILastChange): EPermissionAction => {
  const [from, to] = [toValues(before).status, toValues(after).status];
  if (typeof from !== 'string' || typeof to !== 'string' || from === to) {
    return EPermissionAction.Update;
  }
  if (objectType === EAuditObjectType.FiscalYear) {
    return to === ELockStatus.Locked ? EPermissionAction.LockPeriod : EPermissionAction.Reopen;
  }
  return from === EExpenseItemStatus.NotActivated
    ? EPermissionAction.Update
    : EPermissionAction.Delete;
};

/** A CEO option is changed by the CEO alone, by role and not by cell (FIN-02 QT-88). */
const isCeoOption = ({ objectType, after }: ILastChange): boolean => {
  if (objectType !== EAuditObjectType.ControlSetting) {
    return false;
  }
  const { key: logged } = toValues(after);
  const key = Object.values(EControlSettingKey).find((one) => one === logged);
  return key !== undefined && findControlSettingDefinition(key).isCeoOption;
};

/** A company, a role and its cells change only by the administrator at Hoàn Long (QT-32). */
const GROUP_OBJECTS: ReadonlySet<string> = new Set([
  EAuditObjectType.Company,
  EAuditObjectType.Role,
  EAuditObjectType.RolePermission,
]);

/**
 * The records whose change moves this one along in the same operation, so that their right is the
 * one that counts: the fiscal year, for the first period of a company; the account given a new
 * name, or the request for a payroll account decided, for an employee record.
 */
export const findLeadingObjects = ({
  objectType,
  module,
  action,
}: ILastChange): readonly EAuditObjectType[] => {
  if (objectType === EAuditObjectType.Company && module === EAuditModule.Fin02) {
    return [EAuditObjectType.FiscalYear];
  }
  return objectType === EAuditObjectType.Employee && action === EAuditAction.Update
    ? [EAuditObjectType.User, EAuditObjectType.PayrollAccountRequest]
    : [];
};

/** What a change to an account needed: nothing for one's own, being a CEO for "Khóa khẩn". */
const findUserRight = (line: ILastChange): TSaveRight | null | undefined => {
  if (line.objectType !== EAuditObjectType.User) {
    return undefined;
  }
  if (line.actorId === line.objectId) {
    return null;
  }
  return line.action === EAuditAction.EmergencyLock ? CEO_ALONE : undefined;
};

/**
 * Written by these roles alone, whatever the cells of the others: an employee record by HR (FIN-01
 * QT-23.1), a request for a payroll account by the CEO or the head of HR (QT-44.5).
 */
const ROLES_ALONE: Partial<Record<string, readonly ECompanyRole[]>> = {
  [EAuditObjectType.Company]: [ECompanyRole.CompanyAdmin],
  [EAuditObjectType.Role]: [ECompanyRole.CompanyAdmin],
  [EAuditObjectType.RolePermission]: [ECompanyRole.CompanyAdmin],
  [EAuditObjectType.Employee]: [ECompanyRole.Hr],
  [EAuditObjectType.PayrollAccountRequest]: [ECompanyRole.Ceo, ECompanyRole.Hr],
};

/** What the save of the line needed; `null` when the line does not tell. */
export const findSaveRight = (line: ILastChange): TSaveRight | null => {
  if (isCeoOption(line)) {
    return CEO_ALONE;
  }
  const roles = ROLES_ALONE[line.objectType];
  if (roles) {
    return roles;
  }
  const userRight = findUserRight(line);
  if (userRight !== undefined) {
    return userRight;
  }
  // Roles are given and taken away by the cell "Sửa" (UC 4.9).
  if (line.objectType === EAuditObjectType.UserCompanyRole) {
    return composePermissionCode(EAuditModule.Fin01, EPermissionAction.Update);
  }
  const action =
    line.action === EAuditAction.Update ? findUpdateAction(line) : CELL_ACTIONS[line.action];
  return action && isModule(line.module) ? composePermissionCode(line.module, action) : null;
};

/** Whether only a role at Hoàn Long gave the right, whatever company the line names. */
export const isGroupChange = (line: ILastChange): boolean => GROUP_OBJECTS.has(line.objectType);

/**
 * A shared account takes a new control level, or has its "Khóa ghi sổ" lifted, by a right held at
 * Hoàn Long, whatever company its author works in (FIN-02 QT-63 f).
 */
export const needsRightAtRoot = ({ objectType, action, before, after }: ILastChange): boolean =>
  objectType === EAuditObjectType.Account &&
  (action === EAuditAction.ChangePolicy ||
    (toValues(before).postingLocked === true && toValues(after).postingLocked === false));

/**
 * The roles the person held at the company just before the line; `null` when it does not tell. A
 * removal keeps them in `before`. An assignment keeps no `before`: they are the roles after it
 * without the ones it gave. The setup and the creation of a company log one role that was not
 * there, for someone who held none.
 */
export const readRolesBefore = ({ before, after }: IRoleChange): ECompanyRole[] | null => {
  const held = toRoles(toValues(before).roles);
  if (held) {
    return held;
  }
  const { roles, assignedRoles, role } = toValues(after);
  const [then, given] = [toRoles(roles), toRoles(assignedRoles)];
  if (then && given) {
    return then.filter((one) => !given.includes(one));
  }
  return typeof role === 'string' ? [] : null;
};

/** Whether the cell was on just before the line about it; `null` when the line does not tell. */
export const readCellBefore = (before: Prisma.JsonValue | null): boolean | null => {
  const { isOn } = toValues(before);
  return typeof isOn === 'boolean' ? isOn : null;
};
