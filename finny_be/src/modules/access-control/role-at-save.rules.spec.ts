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
  isPartnerCodeChange,
  needsRightAtRoot,
  readCellBefore,
  readRolesBefore,
  readStepRole,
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
    [EAuditAction.Post, EPermissionAction.Post],
    [EAuditAction.AmendPosted, EPermissionAction.AmendPosted],
    [EAuditAction.Cancel, EPermissionAction.AmendPosted],
    [EAuditAction.Reverse, EPermissionAction.Post],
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

  it('an entry given back by the cancellation of its reversal needed the cell of that', () => {
    const line = lineOf({
      module: EAuditModule.Fin13,
      objectType: EAuditObjectType.JournalEntry,
      before: { status: 'REVERSED' },
      after: { status: 'POSTED' },
    });

    expect(findSaveRight(line)).toBe(`${EAuditModule.Fin13}.${EPermissionAction.AmendPosted}`);
  });

  it('FIN-13 a posted entry changed or cancelled needed the cell of both, a reversal "Ghi sổ"', () => {
    const needed = (action: EAuditAction, objectType: EAuditObjectType) =>
      findSaveRight(lineOf({ module: EAuditModule.Fin13, action, objectType }));
    const { CashFlowLine, JournalEntry, MisaVersionEntry } = EAuditObjectType;
    const amend = `${EAuditModule.Fin13}.${EPermissionAction.AmendPosted}`;
    const post = `${EAuditModule.Fin13}.${EPermissionAction.Post}`;

    expect(needed(EAuditAction.AmendPosted, JournalEntry)).toBe(amend);
    expect(needed(EAuditAction.Cancel, JournalEntry)).toBe(amend);
    expect(needed(EAuditAction.Update, MisaVersionEntry)).toBe(amend);
    expect(needed(EAuditAction.Reverse, JournalEntry)).toBe(post);
    // The indicator of a cash line is chosen by who may post (UC 4.14).
    expect(needed(EAuditAction.Update, CashFlowLine)).toBe(post);
    // A draft is edited by the cell "Sửa".
    expect(needed(EAuditAction.Update, JournalEntry)).toBe(
      `${EAuditModule.Fin13}.${EPermissionAction.Update}`,
    );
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

    expect(change(EControlSettingKey.CeoConfirmsThresholdChange)).toBe(Ceo);
    expect(change(EControlSettingKey.PeriodLockDeadlineDay)).toBe(
      cell(EPermissionAction.ChangePolicy),
    );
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

    expect(removed(EAuditObjectType.Employee)).toBe(ECompanyRole.Hr);
    expect(removed(EAuditObjectType.Department)).toBe(
      `${EAuditModule.Fin01Hr}.${EPermissionAction.Delete}`,
    );
  });

  it('FIN-03 QT-19 what belongs to a partner needed "Sửa", an account stopped or deleted "Xóa"', () => {
    const { Create, Update, Delete, Approve } = EAuditAction;
    const {
      PartnerAlias,
      PartnerAttachment,
      PartnerBankAccount,
      PartnerCompanySetting,
      PartnerGroup,
      PartnerMergeSuggestion,
    } = EAuditObjectType;
    const needed = (objectType: EAuditObjectType, action: EAuditAction, after: object = {}) =>
      findSaveRight(lineOf({ module: EAuditModule.Fin03, objectType, action, after }));
    const partnerCell = (action: EPermissionAction) => `${EAuditModule.Fin03}.${action}`;

    const edits = [
      needed(PartnerBankAccount, Create),
      needed(PartnerBankAccount, Update, { isDefault: true }),
      needed(PartnerCompanySetting, Create),
      needed(PartnerCompanySetting, Update),
      needed(PartnerCompanySetting, Delete),
      needed(PartnerAlias, Delete),
      needed(PartnerAttachment, Create),
      needed(PartnerAttachment, Update),
      needed(PartnerAttachment, Delete),
      needed(PartnerMergeSuggestion, Approve),
      needed(PartnerGroup, Create),
      needed(PartnerGroup, Update),
      needed(PartnerGroup, Delete),
    ];
    expect(new Set(edits)).toEqual(new Set([partnerCell(EPermissionAction.Update)]));
    expect(needed(PartnerBankAccount, Update, { isActive: false })).toBe(
      partnerCell(EPermissionAction.Delete),
    );
    expect(needed(PartnerBankAccount, Delete)).toBe(partnerCell(EPermissionAction.Delete));
  });

  it('FIN-03 QT-24 the code of a partner needed the role of a step', () => {
    const isCode = (over: Partial<ILastChange>) =>
      isPartnerCodeChange(
        lineOf({ objectType: EAuditObjectType.Partner, after: { code: 'DT00200' }, ...over }),
      );

    expect(isCode({})).toBe(true);
    expect(isCode({ after: { name: 'B' } })).toBe(false);
    expect(isCode({ action: EAuditAction.Create })).toBe(false);
    expect(isCode({ objectType: EAuditObjectType.Project })).toBe(false);
    expect(readStepRole({ status: 'APPROVED', role: Ceo })).toBe(Ceo);
    expect(readStepRole({ status: 'APPROVED' })).toBeNull();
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
