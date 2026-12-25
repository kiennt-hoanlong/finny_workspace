import {
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import { IHistoryLine } from './record-history.rules';
import { composeAssignmentKeys, explodeUserLine } from './user-history.rules';

const line = (overrides: Partial<IHistoryLine>): IHistoryLine => ({
  seq: 7,
  occurredAt: new Date('2027-01-05T02:15:00.000Z'),
  actorName: 'Quản trị viên',
  action: EAuditAction.Update,
  objectType: EAuditObjectType.User,
  objectId: 'user-1',
  before: null,
  after: null,
  ...overrides,
});

const assignment = (overrides: Partial<IHistoryLine>): IHistoryLine =>
  line({ objectType: EAuditObjectType.UserCompanyRole, objectId: 'user-1:mdr', ...overrides });

describe('the history of a user account (FIN-01 UC 4.5 step 7)', () => {
  it('H27: a new account is one row with its name and email', () => {
    const rows = explodeUserLine(
      line({
        action: EAuditAction.Create,
        after: { name: 'Trưởng bộ phận QC', email: 'qc@mindra.vn', mustChangePassword: true },
      }),
    );

    expect(rows).toEqual([
      expect.objectContaining({
        change: ERecordHistoryChange.Created,
        field: null,
        before: null,
        after: 'Trưởng bộ phận QC · qc@mindra.vn',
      }),
    ]);
  });

  it('H28, H29: an edit gives one row per changed field, the default company by reference', () => {
    const rows = explodeUserLine(
      line({
        before: {
          name: 'QC',
          email: 'cu@mindra.vn',
          phone: '0912',
          defaultCompanyId: 'hl',
          tempPasswordUntil: null,
        },
        after: {
          name: 'QC',
          email: 'moi@mindra.vn',
          phone: null,
          defaultCompanyId: 'mdr',
          tempPasswordUntil: '2027-01-06T02:15:00.000Z',
        },
      }),
    );

    expect(
      rows.map((row) => [row.change, row.field, row.before, row.after, row.reference]),
    ).toEqual([
      [
        ERecordHistoryChange.Updated,
        ERecordHistoryField.Email,
        'cu@mindra.vn',
        'moi@mindra.vn',
        null,
      ],
      [ERecordHistoryChange.Updated, ERecordHistoryField.Phone, '0912', null, null],
      [
        ERecordHistoryChange.Updated,
        ERecordHistoryField.DefaultCompany,
        'hl',
        'mdr',
        'COMPANY_DISPLAY',
      ],
    ]);
  });

  it.each([
    ['H30: a lock', EAuditAction.Update, 'ACTIVE', 'LOCKED', ERecordHistoryChange.Locked],
    [
      'H31: an emergency lock',
      EAuditAction.EmergencyLock,
      'ACTIVE',
      'LOCKED',
      ERecordHistoryChange.EmergencyLocked,
    ],
    ['H30: an unlock', EAuditAction.Update, 'LOCKED', 'ACTIVE', ERecordHistoryChange.Unlocked],
  ])('%s is one row without values', (_case, action, before, after, change) => {
    const rows = explodeUserLine(
      line({
        action,
        before: { status: before, lockedAt: null, lockedById: null },
        after: {
          status: after,
          lockedAt: '2027-01-05T02:15:00.000Z',
          lockedById: 'user-2',
          tempPasswordUntil: '2027-01-06T02:15:00.000Z',
          mustChangePassword: true,
        },
      }),
    );

    expect(rows).toEqual([
      expect.objectContaining({ change, field: null, before: null, after: null }),
    ]);
  });

  it.each([
    [
      'E19: a save that changed nothing',
      { before: { name: 'QC', phone: null }, after: { name: 'QC', phone: null } },
    ],
    [
      'E13: a temporary lock, which carries the email and an IP address',
      {
        action: EAuditAction.TempLock,
        after: { email: 'qc@mindra.vn', ip: '171.244.8.30', lockedUntil: '2027-01-05' },
      },
    ],
    [
      'E13: a refused attempt',
      { action: EAuditAction.Rejected, after: { reason: 'LAST_HOLDER', email: 'qc@mindra.vn' } },
    ],
  ])('%s gives no row', (_case, overrides) => {
    expect(explodeUserLine(line(overrides))).toEqual([]);
  });

  it.each([
    [
      'the owner changes the password',
      { mustChangePassword: true },
      { mustChangePassword: false, passwordChanged: true },
      ERecordHistoryChange.PasswordChanged,
    ],
    [
      'a temporary password is issued',
      { tempPasswordUntil: null },
      { tempPasswordUntil: '2027-01-06T02:15:00.000Z', mustChangePassword: true },
      ERecordHistoryChange.TemporaryPasswordIssued,
    ],
    [
      'a temporary lock is removed',
      { temporaryLocks: [{ ip: '171.244.8.30', lockedUntil: '2027-01-05T02:30:00.000Z' }] },
      { temporaryLocks: [] },
      ERecordHistoryChange.TemporaryLockRemoved,
    ],
  ])('E12, R26: %s: one row that shows no value', (_case, before, after, change) => {
    const rows = explodeUserLine(line({ before, after }));

    expect(rows).toEqual([
      expect.objectContaining({ change, field: null, before: null, after: null }),
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/171\.244|2027-01-06|02:30/);
  });

  // The log keeps no `before` for a creation and no `after` for a deletion: the line itself says
  // which roles it was about.
  it('H32: roles assigned together give one row each, with the company', () => {
    const rows = explodeUserLine(
      assignment({
        action: EAuditAction.Create,
        after: {
          userId: 'user-1',
          companyId: 'mdr',
          roles: [ECompanyRole.Manager, ECompanyRole.ReportViewer, ECompanyRole.Hr],
          assignedRoles: [ECompanyRole.ReportViewer, ECompanyRole.Hr],
        },
      }),
    );

    expect(
      rows.map(({ change, before, after, reference, companyId }) => [
        change,
        before,
        after,
        reference,
        companyId,
      ]),
    ).toEqual([
      [ERecordHistoryChange.RoleAssigned, null, ECompanyRole.ReportViewer, 'ROLE', 'mdr'],
      [ERecordHistoryChange.RoleAssigned, null, ECompanyRole.Hr, 'ROLE', 'mdr'],
    ]);
  });

  it('H32, E10: a role removed names the role before', () => {
    const rows = explodeUserLine(
      assignment({
        action: EAuditAction.Delete,
        actorName: null,
        before: {
          companyId: 'mdr',
          roles: [ECompanyRole.Manager, ECompanyRole.Hr],
          removedRoles: [ECompanyRole.Hr],
        },
      }),
    );

    expect(rows).toEqual([
      expect.objectContaining({
        change: ERecordHistoryChange.RoleRemoved,
        actorName: null,
        before: ECompanyRole.Hr,
        after: null,
        reference: 'ROLE',
        companyId: 'mdr',
      }),
    ]);
  });

  it('a line older than TASK-1358 lists every role held, not which one changed: it gives no row', () => {
    expect(
      explodeUserLine(
        assignment({
          action: EAuditAction.Create,
          after: { companyId: 'mdr', roles: [ECompanyRole.Manager, ECompanyRole.Hr] },
        }),
      ),
    ).toEqual([]);
  });

  it('E11: the setup and a new company write one role in their line', () => {
    const rows = explodeUserLine(
      assignment({
        action: EAuditAction.Create,
        objectId: 'user-1:mdr:COMPANY_ADMIN',
        after: { userId: 'user-1', companyId: 'mdr', role: ECompanyRole.CompanyAdmin },
      }),
    );

    expect(rows).toEqual([
      expect.objectContaining({
        change: ERecordHistoryChange.RoleAssigned,
        after: ECompanyRole.CompanyAdmin,
        companyId: 'mdr',
      }),
    ]);
  });

  it('E11: finds the lines of both shapes by their exact keys', () => {
    const keys = composeAssignmentKeys('user-1', ['mdr']);

    expect(keys).toContain('user-1:mdr');
    expect(keys).toContain('user-1:mdr:COMPANY_ADMIN');
    expect(keys).toHaveLength(1 + Object.values(ECompanyRole).length);
    expect(composeAssignmentKeys('user-1', [])).toEqual([]);
  });
});
