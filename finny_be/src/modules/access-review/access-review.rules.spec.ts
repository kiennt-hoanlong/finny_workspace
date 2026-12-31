import {
  EAttentionNote,
  ECompanyRole,
  EReviewAccountStatus,
  IAccessReviewRow,
} from '@finny/shared';
import {
  composeReviewRows,
  filterReviewRows,
  IReviewAccount,
  IReviewInput,
} from './access-review.rules';

const NOW = new Date('2027-04-05T03:00:00.000Z');
const HL = {
  id: 'hl',
  code: 'HL',
  name: 'Hoàn Long',
  isDualRoleAllowed: false,
  newestEvidenceAt: null,
};
const MDR = {
  id: 'mdr',
  code: 'MDR',
  name: 'Mindra',
  isDualRoleAllowed: false,
  newestEvidenceAt: null,
};

const account = (overrides: Partial<IReviewAccount> = {}): IReviewAccount => ({
  id: 'u1',
  name: 'Trưởng bộ phận QC',
  status: EReviewAccountStatus.Active,
  isResigned: false,
  hasEmployeeRecord: true,
  hasPermissionCell: true,
  lastSeenAt: new Date('2027-04-01T00:00:00.000Z'),
  ...overrides,
});

const compose = (overrides: Partial<IReviewInput> = {}): IReviewInput => ({
  accounts: [account()],
  assignments: [
    {
      userId: 'u1',
      companyId: 'mdr',
      role: ECompanyRole.Manager,
      assignedByName: 'Quản trị viên',
      assignedAt: new Date('2027-01-05T00:00:00.000Z'),
    },
  ],
  companies: [HL, MDR],
  employeesWithoutCitizenId: [],
  custodianships: [],
  roleNames: new Map([
    [ECompanyRole.Manager, 'Quản lý'],
    [ECompanyRole.Accountant, 'Kế toán'],
    [ECompanyRole.Cashier, 'Thủ quỹ'],
  ]),
  now: NOW,
  ...overrides,
});

const notesOf = (input: IReviewInput) => composeReviewRows(input).map(({ notes }) => notes);

describe('composeReviewRows (FIN-01 UC 4.12, steps 1 and 3)', () => {
  it('makes one row per assignment, with no note when nothing needs attention (H18)', () => {
    const rows = composeReviewRows(compose());
    expect(rows).toEqual([
      expect.objectContaining({
        userName: 'Trưởng bộ phận QC',
        companyName: 'Mindra',
        roleName: 'Quản lý',
        assignedByName: 'Quản trị viên',
        notes: [],
      }),
    ]);
  });

  it('marks a locked account still holding roles (QT-10, H20)', () => {
    expect(
      notesOf(compose({ accounts: [account({ status: EReviewAccountStatus.Locked })] })),
    ).toEqual([[EAttentionNote.LockedWithRoles]]);
  });

  it('marks an account without an employee record (QT-02 c, H23)', () => {
    expect(notesOf(compose({ accounts: [account({ hasEmployeeRecord: false })] }))).toEqual([
      [EAttentionNote.NoEmployeeRecord],
    ]);
  });

  it('keeps a locked account without an employee record to the locked note (QT-02 c, TASK-1520)', () => {
    const locked = account({ hasEmployeeRecord: false, status: EReviewAccountStatus.Locked });
    expect(notesOf(compose({ accounts: [locked] }))).toEqual([[EAttentionNote.LockedWithRoles]]);
  });

  it('counts 90 days from the last login: day 90 no note, day 91 a note (QT-46.6, kiểm thêm 5)', () => {
    const at = (iso: string) =>
      compose({
        accounts: [account({ lastSeenAt: new Date('2027-01-04T02:00:00.000Z') })],
        now: new Date(iso),
      });
    expect(notesOf(at('2027-04-04T03:00:00.000Z'))).toEqual([[]]);
    expect(notesOf(at('2027-04-05T03:00:00.000Z'))).toEqual([[EAttentionNote.Inactive90Days]]);
  });

  it('adds to the 90 days that the roles have no screen yet, and says it of nothing else (QT-46.6 d, TASK-1525)', () => {
    const cashier = (overrides: Partial<IReviewAccount>) =>
      composeReviewRows(
        compose({ accounts: [account({ hasPermissionCell: false, ...overrides })] }),
      ).map(({ notes, isRoleWithoutScreen }) => [notes, isRoleWithoutScreen]);
    const lastSeenAt = new Date('2027-01-04T02:00:00.000Z');

    expect(cashier({ lastSeenAt })).toEqual([[[EAttentionNote.Inactive90Days], true]]);
    expect(cashier({ lastSeenAt, hasPermissionCell: true })).toEqual([
      [[EAttentionNote.Inactive90Days], false],
    ]);
    expect(cashier({})).toEqual([[[], false]]);
    expect(cashier({ lastSeenAt, status: EReviewAccountStatus.Locked })).toEqual([
      [[EAttentionNote.LockedWithRoles], false],
    ]);
  });

  it('does not mark a locked account as not logged in for 90 days', () => {
    const notes = notesOf(
      compose({
        accounts: [
          account({ status: EReviewAccountStatus.Locked, lastSeenAt: new Date('2026-01-01') }),
        ],
      }),
    );
    expect(notes).toEqual([[EAttentionNote.LockedWithRoles]]);
  });

  it('marks every row of a person holding a dual-role pair (QT-36, H21)', () => {
    const assignments = [ECompanyRole.Accountant, ECompanyRole.Cashier].map((role) => ({
      userId: 'u1',
      companyId: 'hl',
      role,
      assignedByName: null,
      assignedAt: NOW,
    }));
    expect(notesOf(compose({ assignments }))).toEqual([
      [EAttentionNote.DualRole],
      [EAttentionNote.DualRole],
    ]);
  });

  it('marks the accounting role of someone keeping cash, naming the source (QT-36, H96)', () => {
    const rows = composeReviewRows(
      compose({
        companies: [{ ...HL, isDualRoleAllowed: true, newestEvidenceAt: NOW }, MDR],
        assignments: [
          {
            userId: 'u1',
            companyId: 'hl',
            role: ECompanyRole.Accountant,
            assignedByName: null,
            assignedAt: NOW,
          },
        ],
        custodianships: [
          {
            sourceId: 's1',
            companyId: 'hl',
            custodianUserId: 'u1',
            label: 'TM-HL Quỹ tiền mặt Hoàn Long',
            isEligible: true,
          },
        ],
      }),
    );
    expect(rows.map(({ notes, cashSourceLabel }) => ({ notes, cashSourceLabel }))).toEqual([
      { notes: [EAttentionNote.DualRole], cashSourceLabel: 'TM-HL Quỹ tiền mặt Hoàn Long' },
    ]);
  });

  it('adds a row of its own for a source whose custodian is no longer eligible (QT-37.3 e, H95)', () => {
    const rows = composeReviewRows(
      compose({
        custodianships: [
          {
            sourceId: 's1',
            companyId: 'hl',
            custodianUserId: 'u1',
            label: 'TM-HL Quỹ tiền mặt Hoàn Long',
            isEligible: false,
          },
          {
            sourceId: 's2',
            companyId: 'hl',
            custodianUserId: 'u1',
            label: 'VCB-HL Tiền gửi',
            isEligible: true,
          },
        ],
      }),
    );
    expect(rows.at(-1)).toMatchObject({
      key: 'cash-source:s1',
      role: null,
      assignedByName: null,
      cashSourceLabel: 'TM-HL Quỹ tiền mặt Hoàn Long',
      notes: [EAttentionNote.CustodianIneligible],
    });
    expect(rows).toHaveLength(2);
  });

  it('shows resignation instead of the locked note (QT-43.4)', () => {
    expect(
      notesOf(
        compose({ accounts: [account({ isResigned: true, status: EReviewAccountStatus.Locked })] }),
      ),
    ).toEqual([[EAttentionNote.ResignedWithRoles]]);
    expect(notesOf(compose({ accounts: [account({ isResigned: true })] }))).toEqual([
      [EAttentionNote.ResignedAccountOpen],
    ]);
  });

  it('adds a row of its own for a dual-role company without a recent evidence file (QT-36c, H22)', () => {
    const fresh = { ...HL, isDualRoleAllowed: true, newestEvidenceAt: new Date('2026-10-01') };
    const stale = { ...MDR, isDualRoleAllowed: true, newestEvidenceAt: new Date('2026-04-04') };
    const rows = composeReviewRows(compose({ companies: [fresh, stale] }));
    const own = rows.filter((row) => row.role === null);
    expect(own).toEqual([
      expect.objectContaining({
        companyName: 'Mindra',
        userName: null,
        assignedByName: null,
        notes: [EAttentionNote.DualRoleNotReviewed],
      }),
    ]);
  });

  it('adds a row of its own per employee record without a citizen id (QT-21)', () => {
    const rows = composeReviewRows(
      compose({
        employeesWithoutCitizenId: [
          { id: 'e1', companyId: 'mdr', label: 'NV012 Trưởng bộ phận QC' },
        ],
      }),
    );
    expect(rows.at(-1)).toMatchObject({
      employeeLabel: 'NV012 Trưởng bộ phận QC',
      notes: [EAttentionNote.MissingCitizenId],
    });
  });
});

describe('filterReviewRows (UC 4.12, step 2)', () => {
  const rows = composeReviewRows(
    compose({
      accounts: [
        account(),
        account({ id: 'u2', name: 'Thành Be', status: EReviewAccountStatus.Locked }),
      ],
      assignments: [
        {
          userId: 'u1',
          companyId: 'mdr',
          role: ECompanyRole.Manager,
          assignedByName: null,
          assignedAt: NOW,
        },
        {
          userId: 'u2',
          companyId: 'hl',
          role: ECompanyRole.Accountant,
          assignedByName: null,
          assignedAt: NOW,
        },
      ],
      employeesWithoutCitizenId: [{ id: 'e1', companyId: 'mdr', label: 'NV012 Phạm Thị Lan' }],
    }),
  );
  const [companyRow] = composeReviewRows(
    compose({ assignments: [], companies: [{ ...HL, isDualRoleAllowed: true }] }),
  ) as [IAccessReviewRow];

  it('narrows by company, role, status and attention (H19, H20)', () => {
    expect(filterReviewRows(rows, { companyId: 'hl' }).map((row) => row.userName)).toEqual([
      'Thành Be',
    ]);
    expect(filterReviewRows(rows, { role: ECompanyRole.Manager })).toHaveLength(1);
    expect(filterReviewRows(rows, { accountStatus: EReviewAccountStatus.Locked })).toHaveLength(1);
    expect(filterReviewRows(rows, { onlyAttention: true }).map((row) => row.notes[0])).toEqual([
      EAttentionNote.MissingCitizenId,
    ]);
  });

  describe('a locked account among the rows that need attention (TASK-1520)', () => {
    const onlyAttention = (input: Partial<IReviewInput>) =>
      filterReviewRows(composeReviewRows(compose(input)), { onlyAttention: true });
    const locked = { status: EReviewAccountStatus.Locked };
    const cashierToo = [ECompanyRole.Accountant, ECompanyRole.Cashier].map((role) => ({
      userId: 'u1',
      companyId: 'hl',
      role,
      assignedByName: null,
      assignedAt: NOW,
    }));

    it.each([
      ['with a record', {}, {}],
      ['without a record', { hasEmployeeRecord: false }, {}],
      ['holding a dual-role pair', {}, { assignments: cashierToo }],
    ])('is not there, %s, though its row says so without the filter', (_case, held, input) => {
      const accounts = [account({ ...locked, ...held })];
      expect(onlyAttention({ ...input, accounts })).toEqual([]);
      notesOf(compose({ ...input, accounts })).forEach((notes) =>
        expect(notes).toContain(EAttentionNote.LockedWithRoles),
      );
    });

    it('stays when its owner has resigned: the note is about the resignation (QT-43.4)', () => {
      const accounts = [account({ ...locked, isResigned: true })];
      expect(onlyAttention({ accounts }).map(({ notes }) => notes)).toEqual([
        [EAttentionNote.ResignedWithRoles],
      ]);
    });

    it('leaves the row about its cash source, which is not about the account (QT-37.3 e)', () => {
      const custodianships = [
        {
          sourceId: 's1',
          companyId: 'hl',
          custodianUserId: 'u1',
          label: 'TM-HL',
          isEligible: false,
        },
      ];
      expect(
        onlyAttention({ accounts: [account(locked)], custodianships }).map(({ key }) => key),
      ).toEqual(['cash-source:s1']);
    });
  });

  it.each([
    ['part of the name, accents and case ignored', '  THANH ', ['Thành Be']],
    ['a name typed with its accents', 'thành be', ['Thành Be']],
    ['part of the email, case ignored', 'QC@Mindra', ['Trưởng bộ phận QC']],
    ['a blank text', '   ', ['Trưởng bộ phận QC', 'Thành Be', null, null]],
    ['someone who is not there', 'không có ai', []],
  ])('searches by %s (Bảng 3.8, TASK-1519)', (_case, q, names) => {
    const emails = new Map([
      ['u1', 'qc@mindra.vn'],
      ['u2', 'be@hoanlong.vn'],
    ]);
    const found = filterReviewRows([...rows, companyRow], { q }, emails);
    expect(new Set(found.map((row) => row.userName))).toEqual(new Set(names));
    expect(found).toHaveLength(names.length);
  });

  it('finds the row about the employee record of the person searched for (TASK-1519)', () => {
    expect(filterReviewRows([...rows, companyRow], { q: 'lan' }).map(({ key }) => key)).toEqual([
      'employee:e1',
    ]);
  });

  it('keeps the rows of their own out of a role filter', () => {
    expect(filterReviewRows(rows, { role: ECompanyRole.Accountant }).every((row) => row.role)).toBe(
      true,
    );
  });
});
