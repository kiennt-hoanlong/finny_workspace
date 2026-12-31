import {
  EAuditAction,
  EAuditObjectType,
  ERecordHistoryChange,
  ERecordHistoryField,
} from '@finny/shared';
import {
  ACCOUNT_HISTORY_FIELDS,
  collectHistoryReferences,
  COMPANY_HISTORY_FIELDS,
  composeHistoryDraft,
  composeHistoryRange,
  DEPARTMENT_HISTORY_FIELDS,
  EMPLOYEE_HISTORY_FIELDS,
  explodeHistoryLine,
  formatHistoryRatio,
  IHistoryLine,
  resolveHistoryRows,
  toHistoryRows,
} from './record-history.rules';

const AT = new Date('2027-01-05T02:15:00.000Z');

const line = (overrides: Partial<IHistoryLine>): IHistoryLine => ({
  seq: 7,
  occurredAt: AT,
  actorName: 'Quản trị viên',
  action: EAuditAction.Update,
  objectType: EAuditObjectType.Company,
  objectId: 'record-1',
  before: null,
  after: null,
  ...overrides,
});

describe('record history rules', () => {
  it('H04: an account shows a changed control level and a turned-on dimension (FIN-02)', () => {
    const rows = explodeHistoryLine(
      line({
        action: EAuditAction.ChangePolicy,
        objectType: EAuditObjectType.Account,
        before: { manualControlLevel: 'FREE', requiresProject: false, name: 'Phí sàn' },
        after: { manualControlLevel: 'SENSITIVE', requiresProject: true, name: 'Phí sàn' },
      }),
      ACCOUNT_HISTORY_FIELDS,
    );

    expect(rows.map(({ field, before, after }) => ({ field, before, after }))).toEqual([
      { field: ERecordHistoryField.RequiresProject, before: false, after: true },
      { field: ERecordHistoryField.ManualControlLevel, before: 'FREE', after: 'SENSITIVE' },
    ]);
  });

  it('H18: a level raised with the parent names the parent it followed (issue #5)', () => {
    const [row, ...rest] = explodeHistoryLine(
      line({
        action: EAuditAction.ChangePolicy,
        objectType: EAuditObjectType.Account,
        before: { manualControlLevel: 'FREE' },
        after: { manualControlLevel: 'BLOCKED', followedCode: '6417' },
      }),
      ACCOUNT_HISTORY_FIELDS,
    );

    expect(rest).toEqual([]);
    expect(row).toMatchObject({
      field: ERecordHistoryField.ManualControlLevel,
      before: 'FREE',
      after: 'BLOCKED',
      followedCode: '6417',
    });
  });

  it('a change made on the record itself followed nothing', () => {
    const [row] = explodeHistoryLine(
      line({
        action: EAuditAction.ChangePolicy,
        objectType: EAuditObjectType.Account,
        before: { manualControlLevel: 'FREE' },
        after: { manualControlLevel: 'SENSITIVE' },
      }),
      ACCOUNT_HISTORY_FIELDS,
    );

    expect(row?.followedCode).toBeNull();
  });

  it('shows a creation as one row naming the new record by code and name', () => {
    const rows = explodeHistoryLine(
      line({
        action: EAuditAction.Create,
        after: { code: 'MDR', name: 'Mindra', status: 'ACTIVE' },
      }),
      COMPANY_HISTORY_FIELDS,
    );

    expect(rows).toEqual([
      {
        id: '7-0',
        occurredAt: AT.toISOString(),
        actorName: 'Quản trị viên',
        change: ERecordHistoryChange.Created,
        field: null,
        before: null,
        after: 'MDR · Mindra',
        reference: null,
        createdUnderId: null,
        companyId: null,
        followedCode: null,
        permissionCode: null,
      },
    ]);
  });

  it('keeps the parent a department was created under, to be named when read', () => {
    const [created] = explodeHistoryLine(
      line({
        action: EAuditAction.Create,
        objectType: EAuditObjectType.Department,
        after: { code: 'QC', name: 'Phòng QC', parentId: 'department-1', status: 'ACTIVE' },
      }),
      DEPARTMENT_HISTORY_FIELDS,
    );

    expect(created).toEqual(
      expect.objectContaining({
        change: ERecordHistoryChange.Created,
        after: 'QC · Phòng QC',
        reference: null,
        createdUnderId: 'department-1',
      }),
    );
    expect(collectHistoryReferences(created ? [created] : []).DEPARTMENT).toEqual(['department-1']);
  });

  it('gives one row per changed field, in the order of the form, skipping unchanged ones', () => {
    const rows = explodeHistoryLine(
      line({
        before: { name: 'Mindra', address: null, ownershipRatio: '0.92', allowDualRoles: true },
        after: { name: 'Mindra JSC', address: null, ownershipRatio: '0.95', allowDualRoles: false },
      }),
      COMPANY_HISTORY_FIELDS,
    );

    expect(rows.map(({ id, field, before, after }) => ({ id, field, before, after }))).toEqual([
      { id: '7-0', field: ERecordHistoryField.Name, before: 'Mindra', after: 'Mindra JSC' },
      { id: '7-1', field: ERecordHistoryField.DualRoleAllowed, before: true, after: false },
      { id: '7-2', field: ERecordHistoryField.OwnershipRatio, before: '92.00', after: '95.00' },
    ]);
    expect(rows.every((row) => row.change === ERecordHistoryChange.Updated)).toBe(true);
  });

  it('marks the fields that name another record, to be resolved when read', () => {
    const rows = explodeHistoryLine(
      line({
        objectType: EAuditObjectType.Department,
        before: { parentId: null, headUserId: 'user-1' },
        after: { parentId: 'department-2', headUserId: null },
      }),
      DEPARTMENT_HISTORY_FIELDS,
    );

    expect(
      rows.map(({ field, before, after, reference }) => [field, before, after, reference]),
    ).toEqual([
      [ERecordHistoryField.Parent, null, 'department-2', 'DEPARTMENT'],
      [ERecordHistoryField.Head, 'user-1', null, 'USER'],
    ]);
  });

  it.each([
    ['ACTIVE', 'INACTIVE', ERecordHistoryChange.Deactivated],
    ['INACTIVE', 'ACTIVE', ERecordHistoryChange.Reactivated],
  ])('shows a status going from %s to %s as %s', (before, after, change) => {
    const rows = explodeHistoryLine(
      line({ before: { status: before }, after: { status: after } }),
      COMPANY_HISTORY_FIELDS,
    );

    expect(rows).toEqual([
      expect.objectContaining({ change, field: null, before: null, after: null }),
    ]);
  });

  it('shows an evidence file by its name', () => {
    const rows = explodeHistoryLine(
      line({
        action: EAuditAction.Create,
        objectType: EAuditObjectType.CompanyDualRoleEvidence,
        after: { fileName: 'Xac-nhan-2027.pdf', sizeBytes: 1024 },
      }),
      COMPANY_HISTORY_FIELDS,
    );

    expect(rows).toEqual([
      expect.objectContaining({
        change: ERecordHistoryChange.EvidenceUploaded,
        field: null,
        after: 'Xac-nhan-2027.pdf',
      }),
    ]);
  });

  it('writes a stored fraction as a percentage with two decimals', () => {
    expect(formatHistoryRatio('0.92')).toBe('92.00');
    expect(formatHistoryRatio('0.0001')).toBe('0.01');
    expect(formatHistoryRatio('1')).toBe('100.00');
    expect(formatHistoryRatio(null)).toBeNull();
  });

  it('puts the names of related records in place of their ids, null for one deleted since', () => {
    const [parent, head] = explodeHistoryLine(
      line({
        objectType: EAuditObjectType.Department,
        before: { parentId: 'gone', headUserId: 'user-1' },
        after: { parentId: 'department-2', headUserId: 'user-2' },
      }),
      DEPARTMENT_HISTORY_FIELDS,
    );
    const names = {
      COMPANY: new Map<string, string>(),
      COMPANY_DISPLAY: new Map<string, string>(),
      DEPARTMENT: new Map([['department-2', 'QC · Bộ phận QC']]),
      USER: new Map([
        ['user-1', 'Trưởng bộ phận QC'],
        ['user-2', 'Quản trị viên'],
      ]),
      EMPLOYEE: new Map<string, string>(),
      BANK: new Map<string, string>(),
      ROLE: new Map<string, string>(),
    };

    expect(
      resolveHistoryRows(
        [parent, head].flatMap((row) => (row ? [row] : [])),
        names,
        new Map(),
      ),
    ).toEqual([
      expect.objectContaining({ before: null, after: 'QC · Bộ phận QC', parentName: null }),
      expect.objectContaining({ before: 'Trưởng bộ phận QC', after: 'Quản trị viên' }),
    ]);
  });

  it('names the parent of a creation by its name alone, null for a root or one deleted since', () => {
    const create = (parentId: string | null) =>
      explodeHistoryLine(
        line({
          action: EAuditAction.Create,
          objectType: EAuditObjectType.Department,
          after: { code: 'QC', name: 'Phòng QC', parentId },
        }),
        DEPARTMENT_HISTORY_FIELDS,
      );
    const names = {
      COMPANY: new Map(),
      COMPANY_DISPLAY: new Map(),
      DEPARTMENT: new Map(),
      USER: new Map(),
      EMPLOYEE: new Map(),
      BANK: new Map(),
      ROLE: new Map(),
    };
    const departmentNames = new Map([['department-1', 'Ban Giám đốc']]);

    expect(
      resolveHistoryRows(
        [...create('department-1'), ...create(null), ...create('gone')],
        names,
        departmentNames,
      ).map(({ after, parentName }) => [after, parentName]),
    ).toEqual([
      ['QC · Phòng QC', 'Ban Giám đốc'],
      ['QC · Phòng QC', null],
      ['QC · Phòng QC', null],
    ]);
  });

  it('names the company and the role of an assignment, null for a company deleted since', () => {
    const drafts = ['mdr', 'gone'].map((companyId) =>
      composeHistoryDraft(ERecordHistoryChange.RoleAssigned, {
        after: 'REQUESTER',
        reference: 'ROLE',
        companyId,
      }),
    );
    const rows = toHistoryRows(line({}), drafts);
    const names = {
      COMPANY: new Map(),
      COMPANY_DISPLAY: new Map([['mdr', 'Mindra']]),
      DEPARTMENT: new Map(),
      USER: new Map(),
      EMPLOYEE: new Map(),
      BANK: new Map(),
      ROLE: new Map([['REQUESTER', 'Nhân viên (Người lập phiếu)']]),
    };

    expect(collectHistoryReferences(rows)).toMatchObject({
      COMPANY_DISPLAY: ['mdr', 'gone'],
      ROLE: ['REQUESTER'],
    });
    expect(
      resolveHistoryRows(rows, names, new Map()).map(({ after, companyName }) => [
        after,
        companyName,
      ]),
    ).toEqual([
      ['Nhân viên (Người lập phiếu)', 'Mindra'],
      ['Nhân viên (Người lập phiếu)', null],
    ]);
  });

  it('reads a range of days in Vietnam time, both days included', () => {
    expect(composeHistoryRange('2027-01-05', '2027-01-06')).toEqual({
      gte: new Date('2027-01-04T17:00:00.000Z'),
      lt: new Date('2027-01-06T17:00:00.000Z'),
    });
    expect(composeHistoryRange(undefined, '2027-01-06')).toEqual({
      lt: new Date('2027-01-06T17:00:00.000Z'),
    });
    expect(composeHistoryRange(undefined, undefined)).toBeUndefined();
  });

  describe('an employee record (FIN-01 UC 4.8, QT-21a b)', () => {
    const decrypt = (stored: string): string => stored.replace(/^enc:/, '');
    const employeeLine = (overrides: Partial<IHistoryLine>): IHistoryLine =>
      line({ objectType: EAuditObjectType.Employee, ...overrides });

    it('names a new record by its code and full name', () => {
      const rows = explodeHistoryLine(
        employeeLine({
          action: EAuditAction.Create,
          after: { code: 'NV012', fullName: 'Trưởng bộ phận QC' },
        }),
        EMPLOYEE_HISTORY_FIELDS,
        decrypt,
      );

      expect(rows).toEqual([
        expect.objectContaining({
          change: ERecordHistoryChange.Created,
          after: 'NV012 · Trưởng bộ phận QC',
        }),
      ]);
    });

    it('shows a personal number by its last four digits, before and after', () => {
      const rows = explodeHistoryLine(
        employeeLine({
          before: { bankAccountNo: 'enc:0011009876543', bankId: 'vcb' },
          after: { bankAccountNo: 'enc:1903456789012', bankId: 'tcb' },
        }),
        EMPLOYEE_HISTORY_FIELDS,
        decrypt,
      );

      expect(
        rows.map(({ field, before, after, reference }) => [field, before, after, reference]),
      ).toEqual([
        [ERecordHistoryField.PayrollBank, 'vcb', 'tcb', 'BANK'],
        [ERecordHistoryField.PayrollAccountNo, '*********6543', '*********9012', null],
      ]);
      expect(JSON.stringify(rows)).not.toContain('0011009876543');
    });

    it('shows nothing for a number that no longer decrypts, instead of failing the whole history', () => {
      const broken = (): string => {
        throw new Error('This is not an encrypted value');
      };
      const rows = explodeHistoryLine(
        employeeLine({
          before: { bankAccountNo: 'enc:0011009876543' },
          after: { bankAccountNo: 'enc:1903456789012' },
        }),
        EMPLOYEE_HISTORY_FIELDS,
        broken,
      );

      expect(rows.map(({ field, before, after }) => [field, before, after])).toEqual([
        [ERecordHistoryField.PayrollAccountNo, null, null],
      ]);
    });

    it('names the account, the department and the manager by reference', () => {
      const rows = explodeHistoryLine(
        employeeLine({
          before: { userId: null, departmentId: 'dep-1', managerId: null },
          after: { userId: 'user-1', departmentId: 'dep-2', managerId: 'emp-1' },
        }),
        EMPLOYEE_HISTORY_FIELDS,
        decrypt,
      );

      expect(rows.map(({ field, reference }) => [field, reference])).toEqual([
        [ERecordHistoryField.Account, 'USER'],
        [ERecordHistoryField.Department, 'DEPARTMENT'],
        [ERecordHistoryField.Manager, 'EMPLOYEE'],
      ]);
    });

    it.each([
      ['ACTIVE', 'RESIGNED', ERecordHistoryChange.Resigned],
      ['RESIGNED', 'ACTIVE', ERecordHistoryChange.Rehired],
    ])('shows a status going from %s to %s as %s', (before, after, change) => {
      const rows = explodeHistoryLine(
        employeeLine({ before: { status: before }, after: { status: after } }),
        EMPLOYEE_HISTORY_FIELDS,
        decrypt,
      );

      expect(rows).toEqual([expect.objectContaining({ change, field: null })]);
    });

    it('gives no row for a revealed number: showing is not a change', () => {
      expect(
        explodeHistoryLine(
          employeeLine({ action: EAuditAction.Reveal, after: { field: 'citizenId' } }),
          EMPLOYEE_HISTORY_FIELDS,
          decrypt,
        ),
      ).toEqual([]);
    });
  });
});
