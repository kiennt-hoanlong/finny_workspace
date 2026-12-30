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

/** What let someone save: a cell of the matrix, or one role, whatever cells the others have. */
export type TSaveRight = TPermissionCode | typeof ECompanyRole.Ceo | typeof ECompanyRole.Hr;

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
  // FIN-13: "Sửa, hủy bút toán đã ghi sổ" is one cell; a reversal is posted by whoever posts.
  [EAuditAction.Post]: EPermissionAction.Post,
  [EAuditAction.AmendPosted]: EPermissionAction.AmendPosted,
  [EAuditAction.Cancel]: EPermissionAction.AmendPosted,
  [EAuditAction.Reverse]: EPermissionAction.Post,
};

/**
 * What belongs to a partner is edited with it (FIN-03 QT-19): adding a bank account, setting or
 * emptying what a company sets, taking a name off, attaching a file and taking one off, merging
 * another partner into it. The groups partners are in are added and deleted by that cell too (d).
 */
const PARTNER_EDITS: Partial<Record<string, readonly string[]>> = {
  [EAuditObjectType.PartnerBankAccount]: [EAuditAction.Create],
  [EAuditObjectType.PartnerCompanySetting]: [EAuditAction.Create, EAuditAction.Delete],
  [EAuditObjectType.PartnerAlias]: [EAuditAction.Delete],
  [EAuditObjectType.PartnerAttachment]: [EAuditAction.Create, EAuditAction.Delete],
  [EAuditObjectType.PartnerMergeSuggestion]: [EAuditAction.Approve],
  [EAuditObjectType.PartnerGroup]: [EAuditAction.Create, EAuditAction.Delete],
};

/**
 * What a line "Sửa" needed. "Ngừng dùng", "Dùng lại", "Đóng", "Mở lại" are logged as "Sửa" and need
 * the cell "Xóa"; the first use of an expense item ("Kích hoạt") needs "Sửa". A fiscal year only
 * changes status with a period that is locked or reopened (FIN-02 QT-23), an entry by "Sửa" only
 * when its reversal is cancelled (FIN-13 UC 4.5): its other moves are logged under their own name.
 * A posted entry is changed in its MISA version by the cell that amends it (FIN-13 UC 4.18), and
 * the indicator of its cash lines by the one that posts it (UC 4.14).
 */
const findUpdateAction = ({ objectType, before, after }: ILastChange): EPermissionAction => {
  // A bank account of a partner is stopped by a flag, and its line holds what changed alone.
  if (objectType === EAuditObjectType.PartnerBankAccount && 'isActive' in toValues(after)) {
    return EPermissionAction.Delete;
  }
  const [from, to] = [toValues(before).status, toValues(after).status];
  if (objectType === EAuditObjectType.MisaVersionEntry) {
    return EPermissionAction.AmendPosted;
  }
  if (objectType === EAuditObjectType.CashFlowLine) {
    return EPermissionAction.Post;
  }
  if (typeof from !== 'string' || typeof to !== 'string' || from === to) {
    return EPermissionAction.Update;
  }
  if (objectType === EAuditObjectType.FiscalYear) {
    return to === ELockStatus.Locked ? EPermissionAction.LockPeriod : EPermissionAction.Reopen;
  }
  if (objectType === EAuditObjectType.JournalEntry) {
    return EPermissionAction.AmendPosted;
  }
  return from === EExpenseItemStatus.NotActivated
    ? EPermissionAction.Update
    : EPermissionAction.Delete;
};

const findCellAction = (line: ILastChange): EPermissionAction | undefined => {
  if (PARTNER_EDITS[line.objectType]?.includes(line.action)) {
    return EPermissionAction.Update;
  }
  return line.action === EAuditAction.Update ? findUpdateAction(line) : CELL_ACTIONS[line.action];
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

/** What the save of the line needed; `null` when the line does not tell. */
export const findSaveRight = (line: ILastChange): TSaveRight | null => {
  if (isCeoOption(line)) {
    return ECompanyRole.Ceo;
  }
  // An employee record is deleted by HR alone: the cell given to another role is not enough
  // (FIN-01 QT-23.1). Its other lines are not told apart here: a payroll decision writes one too.
  if (line.objectType === EAuditObjectType.Employee && line.action === EAuditAction.Delete) {
    return ECompanyRole.Hr;
  }
  const action = findCellAction(line);
  return action && isModule(line.module) ? composePermissionCode(line.module, action) : null;
};

/** The code of a partner changes by the last step of a request, not by a cell (FIN-03 QT-24). */
export const isPartnerCodeChange = ({ objectType, action, after }: ILastChange): boolean =>
  objectType === EAuditObjectType.Partner &&
  action === EAuditAction.Update &&
  'code' in toValues(after);

/** The role of the step a line "Duyệt" of a code change was approved as. */
export const readStepRole = (after: Prisma.JsonValue | null): ECompanyRole | null =>
  ROLES_IN_ORDER.find((role) => role === toValues(after).role) ?? null;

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
