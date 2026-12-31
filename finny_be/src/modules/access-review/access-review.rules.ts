import {
  EAttentionNote,
  ECompanyRole,
  EReviewAccountStatus,
  IAccessReviewQuery,
  IAccessReviewRow,
  foldSearchText,
} from '@finny/shared';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Dates are counted in Vietnam, whatever the server's clock zone. */
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const INACTIVE_DAYS = 90;
const EVIDENCE_MONTHS = 12;

export interface IReviewAccount {
  id: string;
  name: string;
  status: EReviewAccountStatus;
  /** Every employee record has ended (QT-43.4). */
  isResigned: boolean;
  hasEmployeeRecord: boolean;
  /** Some role held, at a company the viewer reviews or not, has a cell of the matrix (QT-46.6 d). */
  hasPermissionCell: boolean;
  /** The last successful login, or the creation of the account without one (QT-46.6). */
  lastSeenAt: Date;
}

export interface IReviewAssignment {
  userId: string;
  companyId: string;
  role: ECompanyRole;
  assignedByName: string | null;
  assignedAt: Date;
}

export interface IReviewCompany {
  id: string;
  code: string;
  name: string;
  isDualRoleAllowed: boolean;
  newestEvidenceAt: Date | null;
}

export interface IReviewInput {
  accounts: IReviewAccount[];
  assignments: IReviewAssignment[];
  /** The companies the viewer holds the View cell of FIN-01 at, by code. */
  companies: IReviewCompany[];
  employeesWithoutCitizenId: { id: string; companyId: string; label: string }[];
  /** The cash sources in use and who keeps them (QT-36, QT-37.3 e). */
  custodianships: {
    sourceId: string;
    companyId: string;
    custodianUserId: string;
    label: string;
    isEligible: boolean;
  }[];
  roleNames: ReadonlyMap<ECompanyRole, string>;
  now: Date;
}

const dayNumber = (moment: Date): number =>
  Math.floor((moment.getTime() + VIETNAM_OFFSET_MS) / DAY_MS);

const ACCOUNTING_ROLES: readonly ECompanyRole[] = [
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
];
const ADMINISTRATOR_EXTRAS: readonly ECompanyRole[] = [
  ECompanyRole.Manager,
  ECompanyRole.Requester,
];

/** A company where the person holds a pair that only the dual-role mark allows (QT-36 b). */
const holdsDualRole = (roles: readonly ECompanyRole[]): boolean =>
  (roles.includes(ECompanyRole.Cashier) && roles.some((role) => ACCOUNTING_ROLES.includes(role))) ||
  (roles.includes(ECompanyRole.CompanyAdmin) &&
    roles.some((role) => ADMINISTRATOR_EXTRAS.includes(role)));

/** The notes that follow the account onto every one of its rows (UC 4.12, step 3, "đơn vị tính"). */
const findAccountNotes = (
  account: IReviewAccount,
  assignments: readonly IReviewAssignment[],
  now: Date,
): EAttentionNote[] => {
  const notes: EAttentionNote[] = [];
  const isActive = account.status === EReviewAccountStatus.Active;
  // QT-02 c: locking an outsider's account ends this note; the one about its roles remains (QT-10).
  if (isActive && !account.hasEmployeeRecord) {
    notes.push(EAttentionNote.NoEmployeeRecord);
  }
  if (isActive && dayNumber(now) - dayNumber(account.lastSeenAt) > INACTIVE_DAYS) {
    notes.push(EAttentionNote.Inactive90Days);
  }
  const byCompany = new Map<string, ECompanyRole[]>();
  assignments
    .filter(({ userId }) => userId === account.id)
    .forEach(({ companyId, role }) =>
      byCompany.set(companyId, [...(byCompany.get(companyId) ?? []), role]),
    );
  if ([...byCompany.values()].some(holdsDualRole)) {
    notes.push(EAttentionNote.DualRole);
  }
  // A resigned person's note replaces the one of a locked account.
  if (account.isResigned) {
    notes.push(isActive ? EAttentionNote.ResignedAccountOpen : EAttentionNote.ResignedWithRoles);
  } else if (!isActive) {
    notes.push(EAttentionNote.LockedWithRoles);
  }
  return notes;
};

const isEvidenceStale = (company: IReviewCompany, now: Date): boolean => {
  if (company.newestEvidenceAt === null) {
    return true;
  }
  const limit = new Date(now);
  limit.setUTCMonth(limit.getUTCMonth() - EVIDENCE_MONTHS);
  return company.newestEvidenceAt < limit;
};

const ownRow = (
  company: IReviewCompany,
  key: string,
  note: EAttentionNote,
  employeeLabel: string | null = null,
  cashSourceLabel: string | null = null,
): IAccessReviewRow => ({
  key,
  userId: null,
  userName: null,
  accountStatus: null,
  companyId: company.id,
  companyName: company.name,
  role: null,
  roleName: null,
  employeeLabel,
  cashSourceLabel,
  assignedByName: null,
  assignedAt: null,
  notes: [note],
  isRoleWithoutScreen: false,
});

/**
 * Every row of the review, in the order of the people's names, then the companies' codes: one per
 * assignment, then the rows of their own about a company or an employee record (step 3).
 */
export const composeReviewRows = (input: IReviewInput): IAccessReviewRow[] => {
  const companies = new Map(input.companies.map((company) => [company.id, company]));
  const accounts = new Map(input.accounts.map((account) => [account.id, account]));
  const notesOf = new Map(
    input.accounts.map((account) => [
      account.id,
      findAccountNotes(account, input.assignments, input.now),
    ]),
  );
  const assignmentRows = input.assignments.flatMap((assignment) => {
    const company = companies.get(assignment.companyId);
    const account = accounts.get(assignment.userId);
    if (!company || !account) {
      return [];
    }
    // QT-36: an accountant keeping cash holds a pair the dual-role mark allows.
    const kept = ACCOUNTING_ROLES.includes(assignment.role)
      ? input.custodianships.filter(
          (held) => held.custodianUserId === account.id && held.companyId === company.id,
        )
      : [];
    const accountNotes = notesOf.get(account.id) ?? [];
    const notes =
      kept.length > 0 && !accountNotes.includes(EAttentionNote.DualRole)
        ? [...accountNotes, EAttentionNote.DualRole]
        : accountNotes;
    return [
      {
        row: {
          key: `${assignment.userId}:${assignment.companyId}:${assignment.role}`,
          userId: account.id,
          userName: account.name,
          accountStatus: account.status,
          companyId: company.id,
          companyName: company.name,
          role: assignment.role,
          roleName: input.roleNames.get(assignment.role) ?? assignment.role,
          employeeLabel: null,
          cashSourceLabel: kept.length > 0 ? kept.map((held) => held.label).join(', ') : null,
          assignedByName: assignment.assignedByName,
          assignedAt: assignment.assignedAt.toISOString(),
          notes,
          isRoleWithoutScreen:
            notes.includes(EAttentionNote.Inactive90Days) && !account.hasPermissionCell,
        },
        sortKey: `${account.name}\u0000${company.code}`,
      },
    ];
  });
  assignmentRows.sort((a, b) => a.sortKey.localeCompare(b.sortKey, 'vi'));
  const companyRows = input.companies
    .filter((company) => company.isDualRoleAllowed && isEvidenceStale(company, input.now))
    .map((company) => ownRow(company, `company:${company.id}`, EAttentionNote.DualRoleNotReviewed));
  const employeeRows = input.employeesWithoutCitizenId.flatMap((employee) => {
    const company = companies.get(employee.companyId);
    return company
      ? [
          ownRow(
            company,
            `employee:${employee.id}`,
            EAttentionNote.MissingCitizenId,
            employee.label,
          ),
        ]
      : [];
  });
  const custodianRows = input.custodianships
    .filter((held) => !held.isEligible)
    .flatMap((held) => {
      const company = companies.get(held.companyId);
      return company
        ? [
            ownRow(
              company,
              `cash-source:${held.sourceId}`,
              EAttentionNote.CustodianIneligible,
              null,
              held.label,
            ),
          ]
        : [];
    });
  return [
    ...assignmentRows.map(({ row }) => row),
    ...companyRows,
    ...employeeRows,
    ...custodianRows,
  ];
};

/** Whom the search box finds (Bảng 3.8). The row of an employee record names a person too. */
const matchesSearch = (
  { userId, userName, employeeLabel }: IAccessReviewRow,
  q: string,
  emails: ReadonlyMap<string, string>,
): boolean => {
  const email = userId === null ? undefined : emails.get(userId);
  return (
    foldSearchText(userName ?? employeeLabel ?? '').includes(foldSearchText(q)) ||
    (email?.toLowerCase().includes(q.trim().toLowerCase()) ?? false)
  );
};

/**
 * Whether "Chỉ hiện dòng cần chú ý" keeps the row. Not that of a locked account, which can do
 * nothing with its roles: its note shows in the whole table alone (TASK-1520, decided by the
 * project owner; UC 4.12 step 3 lists it). Someone who resigned stays, locked or not (QT-43.4).
 */
const needsAttention = ({ accountStatus, notes }: IAccessReviewRow): boolean =>
  notes.length > 0 &&
  (accountStatus !== EReviewAccountStatus.Locked ||
    notes.includes(EAttentionNote.ResignedWithRoles));

/**
 * The search and the filters of step 2. A role filter leaves the rows of their own out: they have no
 * role. `emails` are those of the accounts, by id: a row does not carry its own.
 */
export const filterReviewRows = (
  rows: readonly IAccessReviewRow[],
  query: Omit<IAccessReviewQuery, 'page' | 'limit'>,
  emails: ReadonlyMap<string, string> = new Map(),
): IAccessReviewRow[] =>
  rows.filter(
    (row) =>
      (!query.q || matchesSearch(row, query.q, emails)) &&
      (query.companyId === undefined || row.companyId === query.companyId) &&
      (query.role === undefined || row.role === query.role) &&
      (query.accountStatus === undefined || row.accountStatus === query.accountStatus) &&
      (query.onlyAttention !== true || needsAttention(row)),
  );
