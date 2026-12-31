import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EControlSettingKey,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { ILastChange } from '../audit-log/audit-log.service';
import {
  findSaveRight,
  findLeadingObjects,
  isGroupChange,
  needsRightAtRoot,
  readCellBefore,
  readRolesBefore,
  ROLES_IN_ORDER,
} from './role-at-save.rules';

const lineOf = (over: Partial<ILastChange>): ILastChange => ({
  seq: 7,
  occurredAt: new Date('2027-01-12T03:05:00.000Z'),
  actorId: 'ktt-2',
  actorName: 'Phạm Thị Hai',
  action: EAuditAction.Update,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.Project,
  objectId: 'p-1',
  before: { name: 'A' },
  after: { name: 'B' },
  companyId: null,
  traceId: 'trace-1',
  ...over,
});
const cell = (action: EPermissionAction) => `${EAuditModule.Fin02}.${action}`;
const { Accountant, ChiefAccountant, Ceo, Manager } = ECompanyRole;

describe('The role a change was saved by (FIN-01 mục 6 dòng 7, 23)', () => {
  it('orders the roles as QT-24 a does', () => {
    expect(ROLES_IN_ORDER).toEqual([
      'REQUESTER',
      'ACCOUNTANT',
      'CHIEF_ACCOUNTANT',
      'MANAGER',
      'CEO',
      'COMPANY_ADMIN',
      'REPORT_VIEWER',
      'CASHIER',
      'HR',
    ]);
  });

  it.each([
    [EAuditAction.Create, EPermissionAction.Create],
    [EAuditAction.Update, EPermissionAction.Update],
    [EAuditAction.Delete, EPermissionAction.Delete],
    [EAuditAction.ChangePolicy, EPermissionAction.ChangePolicy],
  ])('a line %s needed the cell %s', (action, needed) => {
    expect(findSaveRight(lineOf({ action }))).toBe(cell(needed));
  });

  it('a stop or a use again needed "Xóa", the first use of an expense item "Sửa"', () => {
    const move = (from: string, to: string) =>
      findSaveRight(lineOf({ before: { status: from }, after: { status: to } }));

    expect(move('ACTIVE', 'INACTIVE')).toBe(cell(EPermissionAction.Delete));
    expect(move('ACTIVE', 'ACTIVE')).toBe(cell(EPermissionAction.Update));
    expect(move('NOT_ACTIVATED', 'ACTIVE')).toBe(cell(EPermissionAction.Update));
  });

  it('a year locked, or open again, needed the cell of the period', () => {
    const move = (from: string, to: string) =>
      findSaveRight(
        lineOf({
          objectType: EAuditObjectType.FiscalYear,
          before: { status: from },
          after: { status: to },
        }),
      );

    expect(move('OPEN', 'LOCKED')).toBe(cell(EPermissionAction.LockPeriod));
    expect(move('LOCKED', 'OPEN')).toBe(cell(EPermissionAction.Reopen));
  });

  it('a CEO option needed the CEO, a control parameter the cell', () => {
    const change = (key: EControlSettingKey) =>
      findSaveRight(
        lineOf({
          action: EAuditAction.ChangePolicy,
          objectType: EAuditObjectType.ControlSetting,
          after: { key, value: 1 },
        }),
      );

    expect(change(EControlSettingKey.CeoConfirmsThresholdChange)).toEqual([Ceo]);
    expect(change(EControlSettingKey.PeriodLockDeadlineDay)).toBe(
      cell(EPermissionAction.ChangePolicy),
    );
  });

  it('a company, a role and its cells needed the administrator at Hoàn Long', () => {
    for (const objectType of [
      EAuditObjectType.Company,
      EAuditObjectType.Role,
      EAuditObjectType.RolePermission,
    ]) {
      const line = lineOf({ objectType, module: EAuditModule.Fin01 });
      expect(findSaveRight(line)).toEqual([ECompanyRole.CompanyAdmin]);
      expect(isGroupChange(line)).toBe(true);
    }
    // The first period of a company moves with a year, by whoever may write that year.
    const moved = lineOf({ objectType: EAuditObjectType.Company, module: EAuditModule.Fin02 });
    expect(findLeadingObjects(moved)).toEqual([EAuditObjectType.FiscalYear]);
  });

  it('a user needed the cell, the CEO for "Khóa khẩn", and nobody for their own account', () => {
    const user = (over: Partial<ILastChange>) =>
      findSaveRight(
        lineOf({
          objectType: EAuditObjectType.User,
          module: EAuditModule.Fin01,
          objectId: 'someone',
          ...over,
        }),
      );

    expect(user({})).toBe('FIN-01.update');
    expect(user({ before: { status: 'ACTIVE' }, after: { status: 'LOCKED' } })).toBe(
      'FIN-01.delete',
    );
    expect(user({ action: EAuditAction.EmergencyLock })).toEqual([Ceo]);
    expect(user({ objectId: 'ktt-2' })).toBeNull();
  });

  it('the roles of a person needed the cell "Sửa", given or taken away', () => {
    for (const action of [EAuditAction.Create, EAuditAction.Delete]) {
      expect(findSaveRight(lineOf({ objectType: EAuditObjectType.UserCompanyRole, action }))).toBe(
        'FIN-01.update',
      );
    }
  });

  it('an employee record deleted needed the HR role, a department the cell', () => {
    const removed = (objectType: EAuditObjectType) =>
      findSaveRight(
        lineOf({
          action: EAuditAction.Delete,
          module: EAuditModule.Fin01Hr,
          objectType,
          after: null,
        }),
      );

    expect(removed(EAuditObjectType.Employee)).toEqual([ECompanyRole.Hr]);
    expect(removed(EAuditObjectType.Department)).toBe(
      `${EAuditModule.Fin01Hr}.${EPermissionAction.Delete}`,
    );
  });

  it('an employee record saved needed the HR role, but moves with an account or a payroll request', () => {
    const { Create, Update } = EAuditAction;
    const saved = (action: EAuditAction) =>
      lineOf({ action, module: EAuditModule.Fin01Hr, objectType: EAuditObjectType.Employee });

    expect([Create, Update].map((action) => findSaveRight(saved(action)))).toEqual([
      [ECompanyRole.Hr],
      [ECompanyRole.Hr],
    ]);
    expect(findLeadingObjects(saved(Create))).toEqual([]);
    expect(findLeadingObjects(saved(Update))).toEqual([
      EAuditObjectType.User,
      EAuditObjectType.PayrollAccountRequest,
    ]);
    const decided = lineOf({
      module: EAuditModule.Fin01Hr,
      objectType: EAuditObjectType.PayrollAccountRequest,
      before: { status: 'PENDING' },
      after: { status: 'APPROVED' },
    });
    expect(findSaveRight(decided)).toEqual([Ceo, ECompanyRole.Hr]);
  });

  it('a new level, or the lock lifted, of a shared account needed the right at Hoàn Long', () => {
    const account = (over: Partial<ILastChange>) =>
      needsRightAtRoot(lineOf({ objectType: EAuditObjectType.Account, ...over }));

    expect(account({ action: EAuditAction.ChangePolicy })).toBe(true);
    expect(account({ before: { postingLocked: true }, after: { postingLocked: false } })).toBe(
      true,
    );
    expect(account({ before: { postingLocked: false }, after: { postingLocked: true } })).toBe(
      false,
    );
    expect(account({})).toBe(false);
    expect(needsRightAtRoot(lineOf({ action: EAuditAction.ChangePolicy }))).toBe(false);
  });

  it('a line of no module, or of an action no cell names, does not tell', () => {
    expect(findSaveRight(lineOf({ module: null }))).toBeNull();
    expect(findSaveRight(lineOf({ action: EAuditAction.Print }))).toBeNull();
  });

  it('reads the roles held before a removal, an assignment, a setup', () => {
    const read = (before: object | null, after: object | null) =>
      readRolesBefore({ companyId: 'hl', before: before, after: after });

    expect(read({ roles: [ChiefAccountant, Manager], removedRoles: [Manager] }, null)).toEqual([
      ChiefAccountant,
      Manager,
    ]);
    expect(
      read(null, { roles: [ChiefAccountant, Accountant], assignedRoles: [Accountant] }),
    ).toEqual([ChiefAccountant]);
    expect(read(null, { userId: 'u', role: ChiefAccountant })).toEqual([]);
    expect(read(null, { roles: [Accountant] })).toBeNull();
    expect(read(null, null)).toBeNull();
  });

  it('reads whether a cell was on before it was switched', () => {
    expect(readCellBefore({ isOn: true })).toBe(true);
    expect(readCellBefore({ isOn: false })).toBe(false);
    expect(readCellBefore(null)).toBeNull();
  });
});
