import {
  composeFileLinkKey,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { DEPARTMENT_HISTORY_FIELDS, explodeHistoryLine } from './record-history.rules';
import {
  composeComparison,
  composeLinkDrafts,
  composeMilestone,
  hideMilestoneValues,
  IMilestoneLine,
  isHistoryAction,
  moduleOfLine,
} from './record-milestone.rules';

const AT = new Date('2027-01-05T02:15:00.000Z');

const line = (overrides: Partial<IMilestoneLine>): IMilestoneLine => ({
  seq: 7,
  occurredAt: AT,
  actorName: 'Quản trị viên',
  action: EAuditAction.Update,
  objectType: EAuditObjectType.Department,
  objectId: 'record-1',
  before: null,
  after: null,
  module: EAuditModule.Fin01Hr,
  companyId: 'company-1',
  ...overrides,
});

const milestoneOf = (source: IMilestoneLine) => {
  const rows = explodeHistoryLine(source, DEPARTMENT_HISTORY_FIELDS);
  return composeMilestone(source, rows, composeComparison(source, rows, DEPARTMENT_HISTORY_FIELDS));
};

const ROW = {
  id: '7-0',
  occurredAt: AT.toISOString(),
  actorName: null,
  change: ERecordHistoryChange.Updated,
  field: null,
  before: null,
  after: 'x',
  reference: null,
  createdUnderId: null,
  companyId: null,
  followedCode: null,
  permissionCode: null,
};

describe('record milestone rules (FIN-21 UC-03)', () => {
  it('H04: one save that changed two fields is one milestone with two changes', () => {
    const milestone = milestoneOf(
      line({
        before: { name: 'Kế toán', headUserId: 'user-1', parentId: 'dep-0' },
        after: { name: 'Tài chính', headUserId: 'user-2', parentId: 'dep-0' },
      }),
    );

    expect(milestone).toMatchObject({
      id: '7',
      occurredAt: AT.toISOString(),
      actorName: 'Quản trị viên',
      action: EAuditAction.Update,
      module: EAuditModule.Fin01Hr,
      companyId: 'company-1',
    });
    expect(
      milestone?.changes.map(({ field, before, after }) => ({ field, before, after })),
    ).toEqual([
      { field: ERecordHistoryField.Name, before: 'Kế toán', after: 'Tài chính' },
      { field: ERecordHistoryField.Head, before: 'user-1', after: 'user-2' },
    ]);
  });

  it('E32 of FIN-01: a line that changed nothing shown is no milestone', () => {
    expect(milestoneOf(line({ before: { name: 'A' }, after: { name: 'A' } }))).toBeNull();
  });

  it('H07: the comparison has every field the line holds, the changed ones marked', () => {
    const milestone = milestoneOf(
      line({
        before: { name: 'Kế toán', headUserId: 'user-1', parentId: 'dep-0' },
        after: { name: 'Tài chính', headUserId: 'user-1', parentId: 'dep-0' },
      }),
    );

    expect(
      milestone?.comparison?.map(({ field, before, after, isChanged }) => ({
        field,
        before,
        after,
        isChanged,
      })),
    ).toEqual([
      { field: ERecordHistoryField.Name, before: 'Kế toán', after: 'Tài chính', isChanged: true },
      { field: ERecordHistoryField.Parent, before: 'dep-0', after: 'dep-0', isChanged: false },
      { field: ERecordHistoryField.Head, before: 'user-1', after: 'user-1', isChanged: false },
    ]);
    expect(milestone?.comparison?.[1]?.reference).toBe('DEPARTMENT');
  });

  it('H08: a creation compares against nothing before', () => {
    const milestone = milestoneOf(
      line({ action: EAuditAction.Create, after: { code: 'KT', name: 'Kế toán', parentId: null } }),
    );

    expect(milestone?.changes.map(({ change }) => change)).toEqual([ERecordHistoryChange.Created]);
    expect(
      milestone?.comparison?.map(({ field, before, after }) => ({ field, before, after })),
    ).toEqual([
      { field: ERecordHistoryField.Name, before: null, after: 'Kế toán' },
      { field: ERecordHistoryField.Parent, before: null, after: null },
    ]);
  });

  it('H15: a deletion is a milestone that keeps every value from before, nothing after', () => {
    const milestone = milestoneOf(
      line({
        action: EAuditAction.Delete,
        before: { code: 'KT', name: 'Kế toán', headUserId: 'user-1' },
      }),
    );

    expect(milestone?.changes).toHaveLength(1);
    expect(milestone?.changes[0]).toMatchObject({
      change: ERecordHistoryChange.Deleted,
      before: 'KT · Kế toán',
      after: null,
    });
    expect(
      milestone?.comparison?.map(({ field, before, after }) => ({ field, before, after })),
    ).toEqual([
      { field: ERecordHistoryField.Name, before: 'Kế toán', after: null },
      { field: ERecordHistoryField.Head, before: 'user-1', after: null },
    ]);
  });

  it('E09: a milestone without a value has nothing to compare', () => {
    const source = line({ objectType: EAuditObjectType.User });
    const rows = [
      {
        id: '7-0',
        occurredAt: AT.toISOString(),
        actorName: null,
        change: ERecordHistoryChange.PasswordChanged,
        field: null,
        before: null,
        after: null,
        reference: null,
        createdUnderId: null,
        companyId: null,
        followedCode: null,
        permissionCode: null,
      },
    ];

    expect(composeComparison(source, rows)).toBeNull();
  });

  it('H02: a child record without a table of fields compares its own changes', () => {
    const source = line({ objectType: EAuditObjectType.RolePermission });
    const rows = [
      {
        id: '7-0',
        occurredAt: AT.toISOString(),
        actorName: null,
        change: ERecordHistoryChange.PermissionChanged,
        field: null,
        before: false,
        after: true,
        reference: null,
        createdUnderId: null,
        companyId: null,
        followedCode: null,
        permissionCode: 'FIN-13:post',
      },
    ];

    expect(composeComparison(source, rows)).toEqual([
      { ...rows[0], id: '7-c0', isChanged: true, key: null },
    ]);
  });

  it.each([
    [EAuditAction.Create, ERecordHistoryChange.FileAttached, { after: 'hop-dong.pdf' }],
    [EAuditAction.Update, ERecordHistoryChange.FileEdited, { after: 'hop-dong.pdf' }],
    [EAuditAction.Delete, ERecordHistoryChange.FileDetached, { before: 'hop-dong.pdf' }],
  ])('H03: a file link line of action %s is the change %s', (action, change, value) => {
    const values = { fileName: 'hop-dong.pdf', category: 'CONTRACT' };
    const [draft, ...rest] = composeLinkDrafts(
      line({
        objectType: EAuditObjectType.FileLink,
        objectId: composeFileLinkKey(EAuditObjectType.Department, 'record-1', 'file-1'),
        action,
        before: action === EAuditAction.Create ? null : values,
        after: action === EAuditAction.Delete ? null : values,
      }),
    );

    expect(rest).toEqual([]);
    expect(draft).toMatchObject({ change, before: null, after: null, ...value });
  });

  it.each([
    EAuditAction.Create,
    EAuditAction.Update,
    EAuditAction.Delete,
    EAuditAction.Post,
    EAuditAction.Cancel,
    EAuditAction.LockPeriod,
    EAuditAction.Reopen,
    EAuditAction.ChangePolicy,
    EAuditAction.ConfirmDifference,
    EAuditAction.BackupRestore,
    EAuditAction.EmergencyLock,
    EAuditAction.AmendPosted,
    EAuditAction.Unpost,
    EAuditAction.Reverse,
    EAuditAction.Approve,
  ])('E02: %s changes data and is part of a history', (action) => {
    expect(isHistoryAction(action)).toBe(true);
  });

  it.each([
    EAuditAction.Reveal,
    EAuditAction.Rejected,
    EAuditAction.Export,
    EAuditAction.Print,
    EAuditAction.Login,
    EAuditAction.Logout,
    EAuditAction.TempLock,
    EAuditAction.RetentionPurge,
    EAuditAction.LedgerMismatch,
    EAuditAction.JobFailed,
    'SOMETHING_NEW',
  ])('E01: %s changes no data and is left out of a history', (action) => {
    expect(isHistoryAction(action)).toBe(false);
  });

  it('E05: a line written without a module takes the one of its kind of record', () => {
    expect(moduleOfLine(line({ module: null }))).toBe(EAuditModule.Fin01Hr);
    expect(moduleOfLine(line({ module: null, objectType: EAuditObjectType.User }))).toBe(
      EAuditModule.Fin01,
    );
    expect(moduleOfLine(line({ module: EAuditModule.Fin13 }))).toBe(EAuditModule.Fin13);
    expect(moduleOfLine(line({ module: null, objectType: EAuditObjectType.FileLink }))).toBeNull();
    // A module this code does not know is not "no module": its values stay closed.
    const unknown = line({ module: 'FIN-99', objectType: EAuditObjectType.FileLink });
    expect(moduleOfLine(unknown)).toBeNull();
    expect(composeMilestone(unknown, [ROW], null)?.isModuleless).toBe(false);
    expect(composeMilestone(line({ module: null }), [ROW], null)?.isModuleless).toBe(true);
  });

  it('R06: hidden values leave the moment, the person and the action, nothing else', () => {
    const milestone = milestoneOf(
      line({ before: { name: 'Kế toán' }, after: { name: 'Tài chính' } }),
    );
    if (!milestone) {
      throw new Error('a milestone was expected');
    }

    const hidden = hideMilestoneValues(milestone);

    expect(hidden).toMatchObject({
      id: '7',
      actorName: 'Quản trị viên',
      action: EAuditAction.Update,
      changes: [],
      comparison: null,
      isValueHidden: true,
    });
    expect(JSON.stringify(hidden)).not.toContain('Kế toán');
  });
});
