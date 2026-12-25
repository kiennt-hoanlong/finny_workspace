import {
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { IHistoryLine } from './record-history.rules';
import { explodeRoleLine } from './role-history.rules';

const line = (overrides: Partial<IHistoryLine>): IHistoryLine => ({
  seq: 7,
  occurredAt: new Date('2027-01-05T02:15:00.000Z'),
  actorName: 'Quản trị viên',
  action: EAuditAction.Update,
  objectType: EAuditObjectType.Role,
  objectId: ECompanyRole.Accountant,
  before: null,
  after: null,
  ...overrides,
});

const cell = (overrides: Partial<IHistoryLine>): IHistoryLine =>
  line({
    objectType: EAuditObjectType.RolePermission,
    objectId: 'ACCOUNTANT:FIN-04.create',
    ...overrides,
  });

describe('the history of a role (FIN-01 UC 4.11 step 7)', () => {
  it('H49: a new name and a new description are one row each', () => {
    const rows = explodeRoleLine(
      line({
        before: { displayName: 'Kế toán', description: 'Người làm kế toán' },
        after: { displayName: 'Kế toán viên', description: null },
      }),
    );

    expect(rows.map(({ change, field, before, after }) => [change, field, before, after])).toEqual([
      [ERecordHistoryChange.Updated, ERecordHistoryField.Name, 'Kế toán', 'Kế toán viên'],
      [ERecordHistoryChange.Updated, ERecordHistoryField.Description, 'Người làm kế toán', null],
    ]);
  });

  it('H49, E80: a cell switched is one row naming the cell, off then on', () => {
    expect(explodeRoleLine(cell({ before: { isOn: false }, after: { isOn: true } }))).toEqual([
      expect.objectContaining({
        change: ERecordHistoryChange.PermissionChanged,
        field: null,
        permissionCode: 'FIN-04.create',
        before: false,
        after: true,
      }),
    ]);
  });

  it('E79: a cell the setup switched on gives no row', () => {
    expect(
      explodeRoleLine(
        cell({
          action: EAuditAction.Create,
          actorName: null,
          after: { role: ECompanyRole.Accountant, permissionCode: 'FIN-04.create' },
        }),
      ),
    ).toEqual([]);
  });

  it.each([
    [
      'an edit that changed nothing',
      {
        before: { displayName: 'Kế toán', description: null },
        after: { displayName: 'Kế toán', description: null },
      },
    ],
    [
      'a refused attempt',
      { action: EAuditAction.Rejected, after: { reason: 'HARD_LOCK', displayName: 'X' } },
    ],
  ])('E81: %s gives no row', (_case, overrides) => {
    expect(explodeRoleLine(line(overrides))).toEqual([]);
  });
});
